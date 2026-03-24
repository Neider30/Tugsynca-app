"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { PackagePlus, Save, Trash2 } from "lucide-react";
import { collection, doc, getDocs, writeBatch } from "firebase/firestore";
import {
  MaterialCatalogItem,
  MaterialClassification,
  MaterialRequest,
  MaterialRequestStatus,
  QuantityUnit,
} from "@/src/domain/entities/MaterialRequest";
import { UserProfile } from "@/src/domain/entities/UserProfile";
import { createMaterialRequestUseCase } from "@/src/application/use-cases/createMaterialRequest";
import { FirestoreMaterialRequestRepository } from "@/src/infrastructure/repositories/FirestoreMaterialRequestRepository";
import { db } from "@/src/infrastructure/firebase";
import { UndoToast } from "@/src/presentation/components/feedback/UndoToast";
import { FriendlySelect } from "@/src/presentation/components/forms/FriendlySelect";
import { AutocompleteInput } from "@/src/presentation/components/forms/AutocompleteInput";

const materialRequestRepository = new FirestoreMaterialRequestRepository();

const quantityUnits: Array<{ value: QuantityUnit; label: string }> = [
  { value: "UND", label: "UND" },
  { value: "KG", label: "KG" },
  { value: "PACA", label: "PACA" },
  { value: "CUNETE", label: "CUÑETE" },
  { value: "LITRO", label: "LITRO" },
  { value: "PAR", label: "PAR" },
  { value: "PAQ", label: "PAQ" },
  { value: "MTS", label: "MTS" },
];

const purchaseGroupLabel: Record<MaterialClassification, string> = {
  consumible: "Consumible",
  epp_y_salvamento: "EPP y Salvamento",
  herramientas: "Herramientas",
  aseo_y_cafeteria: "Aseo y Cafeteria",
  papeleria: "Papeleria",
};

const statusOptions: Array<{ value: MaterialRequestStatus; label: string }> = [
  { value: "PENDIENTE DE T", label: "PENDIENTE DE T" },
  { value: "EAPROB", label: "EAPROB" },
  { value: "APROBADO", label: "APROBADO" },
  { value: "CANCELADO", label: "CANCELADO" },
  { value: "ABORDO", label: "ABORDO" },
];

const purchaseGroupOrder: MaterialClassification[] = [
  "consumible",
  "epp_y_salvamento",
  "herramientas",
  "aseo_y_cafeteria",
  "papeleria",
];

const preferredTugOrder = ["GPC BARU", "GPC ROSARIO", "GPC TESORO"] as const;
const requesterTugOptions: string[] = [...preferredTugOrder];

function isRequesterTug(value: string | undefined): value is (typeof preferredTugOrder)[number] {
  if (!value) {
    return false;
  }

  return requesterTugOptions.includes(value);
}

function buildMaterialDocId(part: string, nameNormalized: string): string {
  const source = `${part || "sin-parte"}-${nameNormalized}`;
  return source.replace(/[^a-z0-9-_]/gi, "-").replace(/-+/g, "-").slice(0, 140);
}

function normalizeHeader(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function normalizeToken(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeLookup(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function detectDelimiter(rows: string[]): string | null {
  // Delimitadores candidatos: tabulación, punto y coma, coma
  const delimiters = ["\t", ";", ","] as const;
  // Tomar una muestra de las primeras filas para análisis
  const sample = rows.slice(0, 6);

  // Calcular el score de cada delimitador según ocurrencias en la muestra
  const scores = delimiters.map((delim) =>
    sample.reduce((sum, row) => sum + Math.max(0, row.split(delim).length - 1), 0)
  );

  // Buscar el delimitador con mayor score
  const max = Math.max(...scores);
  const idx = scores.findIndex((score) => score === max);

  return max > 0 ? delimiters[idx] : null;
}

function findBestColumn(cells: string[], type: "name" | "part" | "classification"): number {
  const scores = cells.map((raw) => {
    const cell = normalizeToken(raw);
    if (!cell) {
      return -1;
    }

    if (type === "name") {
      if (cell === "descripcion" || cell === "descripcion material" || cell === "material") {
        return 100;
      }

      if (
        (cell.includes("descripcion") || cell.includes("material") || cell.includes("nombre")) &&
        !cell.includes("clasificacion") &&
        !cell.includes("categoria") &&
        !cell.includes("grupo") &&
        !cell.includes("parte") &&
        !cell.includes("codigo")
      ) {
        return 70;
      }

      return -1;
    }

    if (type === "part") {
      if (
        cell === "parte" ||
        cell === "parte maximo" ||
        cell === "numero de parte" ||
        cell === "numero parte" ||
        cell === "nro parte" ||
        cell === "part number" ||
        cell === "part no"
      ) {
        return 100;
      }

      if (
        cell.includes("parte") ||
        cell.includes("part number") ||
        cell.includes("part no") ||
        (cell.includes("codigo") && cell.includes("material"))
      ) {
        return 75;
      }

      return -1;
    }

    if (
      cell === "clasificacion" ||
      cell === "categoria" ||
      cell === "grupo" ||
      cell === "familia" ||
      cell === "linea"
    ) {
      return 100;
    }

    if (
      cell.includes("clasificacion") ||
      cell.includes("categoria") ||
      cell.includes("grupo") ||
      cell.includes("familia")
    ) {
      return 75;
    }

    return -1;
  });

  let bestIndex = -1;
  let bestScore = -1;

  scores.forEach((score, index) => {
    if (score > bestScore) {
      bestScore = score;
      bestIndex = index;
    }
  });

  return bestScore >= 0 ? bestIndex : -1;
}

function extractPart(value: string): string {
  const cleaned = value.replace(/^"+|"+$/g, "").trim();
  if (!cleaned) {
    return "";
  }

  const withoutLabels = cleaned
    .replace(/parte\s*maxim[oa]?\s*[:\-]?/gi, " ")
    .replace(/parte\s*[:\-]?/gi, " ")
    .replace(/part\s*number\s*[:\-]?/gi, " ")
    .replace(/part\s*no\.?\s*[:\-]?/gi, " ")
    .replace(/codigo\s*material\s*[:\-]?/gi, " ")
    .replace(/codigo\s*[:\-]?/gi, " ")
    .trim();

  const tokenMatch = withoutLabels.match(/[\p{L}\p{N}]{3,}(?:[-./][\p{L}\p{N}]{2,})*/u);
  if (!tokenMatch) {
    return "";
  }

  const token = tokenMatch[0].trim();
  if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}$/.test(token)) {
    return "";
  }

  return token;
}

function detectPurchaseGroup(value: string): MaterialClassification | null {
  const normalized = normalizeToken(value);
  if (!normalized) {
    return null;
  }

  if (normalized.includes("aseo") || normalized.includes("cafeter")) {
    return "aseo_y_cafeteria";
  }

  if (normalized.includes("papeler")) {
    return "papeleria";
  }

  if (normalized.includes("herramient")) {
    return "herramientas";
  }

  if (normalized.includes("epp") || normalized.includes("salvament")) {
    return "epp_y_salvamento";
  }

  if (normalized.includes("consum")) {
    return "consumible";
  }

  return null;
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];

    if (char === '"') {
      const nextChar = line[index + 1];
      if (inQuotes && nextChar === '"') {
        current += '"';
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = "";
      continue;
    }

    current += char;
  }

  cells.push(current.trim());

  return cells.map((cell) => cell.replace(/^"+|"+$/g, "").trim());
}

function parseMaterialCatalogText(raw: string): Array<{
  name: string;
  part: string;
  classification: MaterialClassification;
  nameNormalized: string;
}> {
  const rows = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const result: Array<{
    name: string;
    part: string;
    classification: MaterialClassification;
    nameNormalized: string;
  }> = [];

  const dedupe = new Set<string>();

  const firstRow = rows[0] ?? "";
  const delimiter = detectDelimiter(rows);

  let dataRows = rows;
  let nameColumn = -1;
  let partColumn = -1;
  let purchaseGroupColumn = -1;
  let hasHeader = false;

  if (delimiter) {
    const headerCells = splitDelimitedLine(firstRow, delimiter).map((cell) => cell.trim());

    nameColumn = findBestColumn(headerCells, "name");
    partColumn = findBestColumn(headerCells, "part");
    purchaseGroupColumn = findBestColumn(headerCells, "classification");

    hasHeader = nameColumn >= 0 || partColumn >= 0 || purchaseGroupColumn >= 0;
    if (hasHeader) {
      dataRows = rows.slice(1);
    }
  }

  for (const row of dataRows) {
    const normalizedRow = normalizeHeader(row);
    if (normalizedRow === "descripcion" || normalizedRow === "material") {
      continue;
    }

    const cells = delimiter ? splitDelimitedLine(row, delimiter) : [];

    const purchaseGroupFromColumn =
      purchaseGroupColumn >= 0 && cells[purchaseGroupColumn]
        ? detectPurchaseGroup(cells[purchaseGroupColumn])
        : null;
    const purchaseGroupFromRow = !hasHeader ? detectPurchaseGroup(row) : null;
    const purchaseGroup = purchaseGroupFromColumn ?? purchaseGroupFromRow ?? "consumible";

    const partFromColumnRaw = partColumn >= 0 ? cells[partColumn] ?? "" : "";
    const partFromColumn = extractPart(partFromColumnRaw);
    const partFromPattern = !hasHeader
      ? (row.match(/\b[\p{L}\p{N}]{3,}(?:[-./][\p{L}\p{N}]{2,})*\b/u)?.[0] ?? "")
      : "";
    const part = partFromColumn || partFromPattern;

    let name =
      nameColumn >= 0 && cells[nameColumn]
        ? cells[nameColumn]
        : row;

    if (name === row && part) {
      const idx = row.toLowerCase().indexOf(part.toLowerCase());
      if (idx > 0) {
        name = row.slice(0, idx).trim();
      }
    }

    name = name.replace(/^"+|"+$/g, "").trim();
    if (!name) {
      continue;
    }

    const nameNormalized = normalizeLookup(name);
    const key = `${part}|${nameNormalized}`;
    if (dedupe.has(key)) {
      continue;
    }

    dedupe.add(key);
    result.push({
      name,
      part,
      classification: purchaseGroup,
      nameNormalized,
    });
  }

  return result;
}

async function readCatalogFileAsText(file: File): Promise<string> {
  const lowerName = file.name.toLowerCase();
  const isExcel = lowerName.endsWith(".xlsx") || lowerName.endsWith(".xls");

  if (!isExcel) {
    return file.text();
  }

  const XLSX = await import("xlsx");
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const firstSheetName = workbook.SheetNames[0];

  if (!firstSheetName) {
    return "";
  }

  const sheet = workbook.Sheets[firstSheetName];
  return XLSX.utils.sheet_to_csv(sheet, { FS: ";" });
}

function formatDateLabel(value: string): string {
  if (!value) {
    return "-";
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return parsed.toLocaleDateString("es-CO", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function formatQuantityUnit(unit: string): string {
  const normalized = unit.trim().toUpperCase();
  if (normalized === "CUNETE" || normalized === "CUÑETE") {
    return "CUÑETE";
  }

  return normalized || "-";
}

function toMonthGroup(value: string): { key: string; label: string } {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return { key: "0000-00", label: "Sin fecha" };
  }

  const month = String(parsed.getMonth() + 1).padStart(2, "0");
  const year = parsed.getFullYear();
  return {
    key: `${year}-${month}`,
    label: parsed.toLocaleDateString("es-CO", {
      month: "long",
      year: "numeric",
    }),
  };
}

function formatConsolidatedMonthTitle(
  classification: MaterialClassification,
  monthKey: string
): string {
  if (monthKey === "0000-00") {
    return `CONSOLIDADO ${purchaseGroupLabel[classification].toUpperCase()} SIN FECHA`;
  }

  const [yearPart, monthPart] = monthKey.split("-");
  const year = Number(yearPart);
  const month = Number(monthPart);

  if (!year || !month) {
    return `CONSOLIDADO ${purchaseGroupLabel[classification].toUpperCase()} ${monthKey}`;
  }

  const date = new Date(year, month - 1, 1);
  const label = date
    .toLocaleDateString("es-CO", { month: "long", year: "numeric" })
    .replace(" de ", " ")
    .toUpperCase();

  return `CONSOLIDADO ${purchaseGroupLabel[classification].toUpperCase()} ${label}`;
}

export function MaterialRequestsSection({
  currentUser,
  managerOnly = false,
  showTitle = true,
}: {
  currentUser: UserProfile;
  managerOnly?: boolean;
  showTitle?: boolean;
}) {
  const isRequester =
    !managerOnly && (currentUser.role === "capitan" || currentUser.role === "operario");
  const isManager =
    currentUser.role === "admin" ||
    currentUser.role === "oficina" ||
    currentUser.role === "OfficeGPCTugs";

  const [catalog, setCatalog] = useState<MaterialCatalogItem[]>([]);
  const [myRequests, setMyRequests] = useState<MaterialRequest[]>([]);
  const [allRequests, setAllRequests] = useState<MaterialRequest[]>([]);

  const [requesterName, setRequesterName] = useState(currentUser.fullName);
  const [requesterTug, setRequesterTug] = useState<string>(() => {
    if (isRequesterTug(currentUser.tug)) {
      return currentUser.tug;
    }

    return requesterTugOptions[0];
  });
  const [materialName, setMaterialName] = useState("");
  const [partInput, setPartInput] = useState("");
  const [selectedCatalogItem, setSelectedCatalogItem] = useState<MaterialCatalogItem | null>(null);
  const [sentDate, setSentDate] = useState(new Date().toISOString().slice(0, 10));
  const [quantity, setQuantity] = useState<string>("");
  const [quantityUnit, setQuantityUnit] = useState<QuantityUnit>("UND");
  const [isSavingRequest, setIsSavingRequest] = useState(false);
  const [activeManagerTug, setActiveManagerTug] = useState<string>("");
  const [activePurchaseGroupByTug, setActivePurchaseGroupByTug] = useState<
    Record<string, MaterialClassification | null>
  >({});
  const [catalogImporting, setCatalogImporting] = useState(false);
  const [catalogImportResult, setCatalogImportResult] = useState<string | null>(null);
  const [deletingRequestIds, setDeletingRequestIds] = useState<Record<string, boolean>>({});
  const [deletedRequestToast, setDeletedRequestToast] = useState<{
    item: MaterialRequest;
    timeoutId: number;
  } | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);
  const [expandedObservationPopover, setExpandedObservationPopover] = useState<{
    requestId: string;
    observations: string;
    top: number;
    left: number;
    width: number;
  } | null>(null);

  useEffect(() => {
    if (!expandedObservationPopover) {
      return;
    }

    const activeRequestId = expandedObservationPopover.requestId;

    function closeOnOutsideClick(event: MouseEvent) {
      const target = event.target;
      if (!(target instanceof Element)) {
        return;
      }

      if (target.closest(`[data-observation-root="${activeRequestId}"]`)) {
        return;
      }

      if (target.closest('[data-observation-panel="true"]')) {
        return;
      }

      setExpandedObservationPopover(null);
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setExpandedObservationPopover(null);
      }
    }

    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);

    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [expandedObservationPopover]);

  const [draftById, setDraftById] = useState<
    Record<string, { 
      status: MaterialRequestStatus; 
      materialRequestNumber: string;
      observations: string;
    }>
  >({});

  useEffect(() => {
    const unsubCatalog = materialRequestRepository.subscribeCatalog(setCatalog);

    const unsubMyRequests = isRequester
      ? materialRequestRepository.subscribeByRequester(currentUser.uid, setMyRequests)
      : () => undefined;

    const unsubAllRequests = isManager
      ? materialRequestRepository.subscribeAll(setAllRequests)
      : () => undefined;

    return () => {
      unsubCatalog();
      unsubMyRequests();
      unsubAllRequests();
    };
  }, [currentUser.uid, isManager, isRequester]);

  useEffect(() => {
    if (!isManager) {
      return;
    }

    setDraftById((previous) => {
      const next: Record<string, { status: MaterialRequestStatus; materialRequestNumber: string; observations: string }> = {};

      allRequests.forEach((item) => {
        const previousDraft = previous[item.id];
        next[item.id] = {
          status: previousDraft?.status ?? item.status,
          materialRequestNumber: previousDraft?.materialRequestNumber ?? item.materialRequestNumber ?? "",
          observations: previousDraft?.observations ?? item.observations ?? "",
        };
      });

      return next;
    });
  }, [allRequests, isManager]);

  const materialOptions = useMemo(() => catalog.map((item) => item.name), [catalog]);

  const groupedRequests = useMemo(() => {
    return allRequests.reduce<Record<string, Record<MaterialClassification, MaterialRequest[]>>>(
      (acc, item) => {
        if (!acc[item.tug]) {
          acc[item.tug] = {
            consumible: [],
            epp_y_salvamento: [],
            herramientas: [],
            aseo_y_cafeteria: [],
            papeleria: [],
          };
        }

        acc[item.tug][item.classification].push(item);
        return acc;
      },
      {}
    );
  }, [allRequests]);

  const selectedPart = partInput;
  const selectedPurchaseGroup = selectedCatalogItem?.classification ?? null;

  const orderedTugs = useMemo<string[]>(() => [...preferredTugOrder], []);

  useEffect(() => {
    if (!orderedTugs.length) {
      return;
    }

    if (!activeManagerTug || !orderedTugs.includes(activeManagerTug)) {
      setActiveManagerTug(orderedTugs[0]);
    }
  }, [activeManagerTug, orderedTugs]);

  useEffect(() => {
    if (isRequesterTug(currentUser.tug)) {
      setRequesterTug(currentUser.tug);
      return;
    }

    setRequesterTug(requesterTugOptions[0]);
  }, [currentUser.tug]);

  const activePurchaseGroup = activeManagerTug
    ? activePurchaseGroupByTug[activeManagerTug] ?? null
    : null;

  const activePurchaseGroupItems =
    activeManagerTug && activePurchaseGroup
      ? groupedRequests[activeManagerTug]?.[activePurchaseGroup] ?? []
      : [];

  const myRequestsBySelectedTug = useMemo(
    () => myRequests.filter((item) => item.tug === requesterTug),
    [myRequests, requesterTug]
  );

  const myRequestsByPurchaseGroup = useMemo(() => {
    const grouped: Record<MaterialClassification, MaterialRequest[]> = {
      consumible: [],
      epp_y_salvamento: [],
      herramientas: [],
      aseo_y_cafeteria: [],
      papeleria: [],
    };

    myRequestsBySelectedTug.forEach((item) => {
      grouped[item.classification].push(item);
    });

    return grouped;
  }, [myRequestsBySelectedTug]);

  const myRequestsByPurchaseGroupByMonth = useMemo(() => {
    return purchaseGroupOrder.flatMap((purchaseGroup) => {
      const items = myRequestsByPurchaseGroup[purchaseGroup];
      if (!items.length) {
        return [];
      }

      const groupedByMonth = items.reduce<Record<string, MaterialRequest[]>>((acc, item) => {
        const monthKey = toMonthGroup(item.sentDate).key;
        if (!acc[monthKey]) {
          acc[monthKey] = [];
        }

        acc[monthKey].push(item);
        return acc;
      }, {});

      return Object.entries(groupedByMonth)
        .sort(([a], [b]) => b.localeCompare(a))
        .map(([monthKey, monthItems]) => ({
          classification: purchaseGroup,
          monthKey,
          items: monthItems,
        }));
    });
  }, [myRequestsByPurchaseGroup]);

  const activePurchaseGroupItemsByMonth = useMemo(() => {
    const grouped = activePurchaseGroupItems.reduce<
      Record<string, { label: string; items: MaterialRequest[] }>
    >((acc, item) => {
      const monthGroup = toMonthGroup(item.sentDate);
      if (!acc[monthGroup.key]) {
        acc[monthGroup.key] = { label: monthGroup.label, items: [] };
      }

      acc[monthGroup.key].items.push(item);
      return acc;
    }, {});

    return Object.entries(grouped)
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([key, value]) => ({ key, ...value }));
  }, [activePurchaseGroupItems]);

  function syncMaterialFromValue(value: string) {
    setMaterialName(value);
    const normalized = normalizeLookup(value);

    if (!normalized) {
      setSelectedCatalogItem(null);
      setPartInput("");
      return;
    }

    const matched =
      catalog.find((item) => normalizeLookup(item.nameNormalized) === normalized) ??
      catalog.find((item) => normalizeLookup(item.name) === normalized) ??
      null;
    setSelectedCatalogItem(matched);
    if (matched) {
      setPartInput(matched.part);
    }
  }

  function syncPartFromValue(value: string) {
    setPartInput(value);
    const normalized = normalizeLookup(value);

    if (!normalized) {
      setSelectedCatalogItem(null);
      return;
    }

    const matched =
      catalog.find((item) => normalizeLookup(item.part) === normalized) ?? null;

    setSelectedCatalogItem(matched);
    if (matched) {
      setMaterialName(matched.name);
    }
  }

  async function submitMaterialRequest() {
    if (!isRequester || !requesterName.trim() || !selectedCatalogItem || !sentDate || isSavingRequest || !quantity.trim()) {
      return;
    }

    setIsSavingRequest(true);

    try {
      const now = new Date().toISOString();
      const parsedQuantity = parseFloat(quantity);
      if (Number.isNaN(parsedQuantity) || parsedQuantity <= 0) {
        return;
      }

      await createMaterialRequestUseCase(materialRequestRepository, {
        requesterUid: currentUser.uid,
        requesterName: requesterName.trim(),
        tug: requesterTug,
        materialName: selectedCatalogItem.name,
        part: partInput.trim() || selectedCatalogItem.part,
        quantity: parsedQuantity,
        quantityUnit,
        classification: selectedCatalogItem.classification,
        sentDate,
        status: "PENDIENTE DE T",
        materialRequestNumber: null,
        updatedByUid: null,
        observations: "",
        createdAt: now,
        updatedAt: now,
      });

      setMaterialName("");
      setPartInput("");
      setSelectedCatalogItem(null);
      setSentDate(new Date().toISOString().slice(0, 10));
      setQuantity("");
      setQuantityUnit("UND");
    } finally {
      setIsSavingRequest(false);
    }
  }

  async function saveTrackingUpdate(item: MaterialRequest) {
    const draft = draftById[item.id];
    if (!draft || !isManager) {
      return;
    }

    await materialRequestRepository.updateTracking(item.id, {
      status: draft.status,
      materialRequestNumber: draft.materialRequestNumber.trim() || null,
      updatedByUid: currentUser.uid,
    });

    // Also save observations if they changed
    if (draft.observations !== item.observations) {
      await materialRequestRepository.updateObservations(item.id, draft.observations, currentUser.uid);
    }
  }

  async function deleteRequest(item: MaterialRequest) {
    if (!isRequester || item.requesterUid !== currentUser.uid || item.status !== "PENDIENTE DE T") {
      return;
    }

    if (deletingRequestIds[item.id]) {
      return;
    }

    setDeletingRequestIds((prev) => ({ ...prev, [item.id]: true }));
    try {
      await materialRequestRepository.remove(item.id);

      if (deletedRequestToast) {
        window.clearTimeout(deletedRequestToast.timeoutId);
      }

      const timeoutId = window.setTimeout(() => {
        setDeletedRequestToast(null);
      }, 8000);

      setDeletedRequestToast({ item, timeoutId });
    } finally {
      setDeletingRequestIds((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    }
  }

  async function undoDeleteRequest() {
    if (!deletedRequestToast) {
      return;
    }

    const { item, timeoutId } = deletedRequestToast;
    window.clearTimeout(timeoutId);

    await createMaterialRequestUseCase(materialRequestRepository, {
      requesterUid: item.requesterUid,
      requesterName: item.requesterName,
      tug: item.tug,
      materialName: item.materialName,
      part: item.part,
      quantity: item.quantity || 1,
      quantityUnit: item.quantityUnit,
      classification: item.classification,
      sentDate: item.sentDate,
      status: item.status,
      materialRequestNumber: item.materialRequestNumber,
      updatedByUid: item.updatedByUid,
      observations: item.observations,
      createdAt: item.createdAt,
      updatedAt: new Date().toISOString(),
    });

    setDeletedRequestToast(null);
  }

  function closeDeletedRequestToast() {
    if (!deletedRequestToast) {
      return;
    }

    window.clearTimeout(deletedRequestToast.timeoutId);
    setDeletedRequestToast(null);
  }

  function toggleRequestObservations(item: MaterialRequest, trigger: HTMLButtonElement | null) {
    const observations = item.observations?.trim();
    if (!observations) {
      return;
    }

    if (expandedObservationPopover?.requestId === item.id) {
      setExpandedObservationPopover(null);
      return;
    }

    if (!trigger || !sectionRef.current) {
      return;
    }

    const margin = 12;
    const preferredWidth = 340;
    const minWidth = 220;

    const triggerRect = trigger.getBoundingClientRect();
    const sectionRect = sectionRef.current.getBoundingClientRect();
    const availableWidth = Math.max(minWidth, sectionRect.width - margin * 2);
    const width = Math.min(preferredWidth, availableWidth);

    const centerX = triggerRect.left - sectionRect.left + triggerRect.width / 2;
    const minCenter = width / 2 + margin;
    const maxCenter = sectionRect.width - width / 2 - margin;
    const left = Math.min(Math.max(centerX, minCenter), maxCenter);

    const topBelow = triggerRect.bottom - sectionRect.top + 8;
    const top = topBelow;

    setExpandedObservationPopover({
      requestId: item.id,
      observations,
      top,
      left,
      width,
    });
  }

  async function importCatalogFromFile(file: File) {
    if (catalogImporting) {
      return;
    }

    const raw = await readCatalogFileAsText(file);
    const parsedItems = parseMaterialCatalogText(raw);

    if (!parsedItems.length) {
      setCatalogImportResult("No se detectaron materiales validos para importar.");
      return;
    }

    setCatalogImporting(true);
    setCatalogImportResult(null);

    try {
      const materialsRef = collection(db, "materials");
      const existingSnapshot = await getDocs(materialsRef);

      // Borrado en paralelo por lotes
      const deleteChunkSize = 400;
      const deletePromises: Promise<void>[] = [];
      for (let index = 0; index < existingSnapshot.docs.length; index += deleteChunkSize) {
        const batch = writeBatch(db);
        const chunk = existingSnapshot.docs.slice(index, index + deleteChunkSize);
        chunk.forEach((documentSnapshot) => {
          batch.delete(documentSnapshot.ref);
        });
        deletePromises.push(batch.commit());
      }
      await Promise.all(deletePromises);

      // Escritura en paralelo por lotes
      const chunkSize = 350;
      const writePromises: Promise<void>[] = [];
      for (let index = 0; index < parsedItems.length; index += chunkSize) {
        const batch = writeBatch(db);
        const chunk = parsedItems.slice(index, index + chunkSize);
        chunk.forEach((item) => {
          const id = buildMaterialDocId(item.part, item.nameNormalized);
          const ref = doc(materialsRef, id);
          batch.set(
            ref,
            {
              name: item.name,
              part: item.part,
              classification: item.classification,
              nameNormalized: item.nameNormalized,
              updatedAt: new Date().toISOString(),
            },
            { merge: true }
          );
        });
        writePromises.push(batch.commit());
      }
      await Promise.all(writePromises);

      setCatalogImportResult(
        `Base de materiales reemplazada: ${existingSnapshot.size} eliminados, ${parsedItems.length} importados.`
      );
    } catch {
      setCatalogImportResult("No se pudo importar la base de materiales.");
    } finally {
      setCatalogImporting(false);
    }
  }

  if (!isRequester && !isManager) {
    return null;
  }

  return (
    <section ref={sectionRef} className="relative w-full max-w-none rounded-2xl border border-slate-200 bg-white p-4 shadow-panel md:p-6">
      {showTitle ? <h2 className="text-lg font-bold text-slate-900">Consolidado de requisiciones</h2> : null}

      {isRequester ? (
        <div className="mt-4 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <h3 className="text-sm font-semibold text-slate-700 mb-3">Solicitud de materiales</h3>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <input
                value={requesterName}
                onChange={(event) => setRequesterName(event.target.value)}
                placeholder="Nombre de quien solicita"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />

              <AutocompleteInput
                listId="material-catalog-datalist"
                value={materialName}
                options={materialOptions}
                minChars={2}
                maxSuggestions={20}
                wordMatch
                interactive
                placeholder="Nombre del material"
                onChange={syncMaterialFromValue}
                onBlur={syncMaterialFromValue}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />

              <FriendlySelect
                value={requesterTug}
                onChange={(value) => setRequesterTug(value)}
                options={requesterTugOptions.map((tug) => ({ value: tug, label: tug }))}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />

              <input
                type="date"
                value={sentDate}
                onChange={(event) => setSentDate(event.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />

              <input
                value={selectedPart}
                onChange={(event) => syncPartFromValue(event.target.value)}
                onBlur={(event) => syncPartFromValue(event.target.value)}
                placeholder="Parte"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />

              <input
                value={selectedPurchaseGroup ? purchaseGroupLabel[selectedPurchaseGroup] : ""}
                readOnly
                placeholder="Grupo de compra"
                className="rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-700"
              />

              <input
                type="number"
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                placeholder="Cantidad"
                step="any"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />

              <FriendlySelect
                value={quantityUnit}
                onChange={(value) => setQuantityUnit(value as QuantityUnit)}
                options={quantityUnits}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <button
              type="button"
              onClick={() => void submitMaterialRequest()}
              disabled={!selectedCatalogItem || !requesterName.trim() || !sentDate || isSavingRequest}
              className="mt-3 inline-flex items-center gap-2 rounded-xl bg-orange-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-orange-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <PackagePlus className="h-4 w-4" />
              Enviar requisicion
            </button>
          </div>

          <div className="space-y-2">
            <h4 className="text-sm font-semibold text-slate-700">Mis requisiciones</h4>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-sm">
                <thead className="border-b border-slate-200 bg-slate-100">
                  <tr>
                    <th className="px-4 py-2 text-left font-semibold text-slate-900">Fecha</th>
                    <th className="px-4 py-2 text-left font-semibold text-slate-900">Quien Solicita</th>
                    <th className="px-4 py-2 text-left font-semibold text-slate-900">Material</th>
                    <th className="px-4 py-2 text-left font-semibold text-slate-900">Parte</th>
                    <th className="px-4 py-2 text-left font-semibold text-slate-900">Cantidad</th>
                    <th className="px-4 py-2 text-left font-semibold text-slate-900">Estado</th>
                    <th className="px-4 py-2 text-left font-semibold text-slate-900">No. Solicitud</th>
                    <th className="px-4 py-2 text-center font-semibold text-slate-900">Observaciones</th>
                  </tr>
                </thead>
                <tbody>
                  {myRequestsBySelectedTug.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-4 text-center text-slate-500">
                        No hay requisiciones para el remolcador seleccionado.
                      </td>
                    </tr>
                  ) : (
                    myRequestsByPurchaseGroupByMonth.flatMap((group) => {
                      if (!group.items.length) {
                        return [];
                      }

                      const headerRow = (
                        <tr
                          key={`group-${group.classification}-${group.monthKey}`}
                          className="border-b border-slate-200 bg-slate-50"
                        >
                          <td colSpan={8} className="px-4 py-2 text-xs font-semibold text-slate-700">
                            {formatConsolidatedMonthTitle(group.classification, group.monthKey)}
                          </td>
                        </tr>
                      );

                      const itemRows = group.items.map((item) => (
                        <tr key={item.id} className="border-b border-slate-200 hover:bg-slate-50">
                          <td className="px-4 py-3 text-slate-900">{formatDateLabel(item.sentDate)}</td>
                          <td className="px-4 py-3 text-slate-900">{item.requesterName}</td>
                          <td className="px-4 py-3 text-slate-900">{item.materialName}</td>
                          <td className="px-4 py-3 text-slate-900">{item.part || "-"}</td>
                          <td className="px-4 py-3 text-slate-900">
                            {item.quantity} {formatQuantityUnit(item.quantityUnit)}
                          </td>
                          <td className="px-4 py-3">
                            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                              {item.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-slate-900">
                            {item.materialRequestNumber?.trim() ? item.materialRequestNumber : "-"}
                          </td>
                          <td className="px-4 py-3 text-center">
                            {item.observations?.trim() ? (
                              <div className="relative inline-block" data-observation-root={item.id}>
                                <button
                                  type="button"
                                  onClick={(event) => toggleRequestObservations(item, event.currentTarget)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2 py-1 text-xs font-semibold text-white transition hover:bg-blue-500"
                                >
                                  {expandedObservationPopover?.requestId === item.id
                                    ? "Ocultar observaciones"
                                    : "Ver observaciones"}
                                </button>
                              </div>
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </td>
                        </tr>
                      ));

                      return [headerRow, ...itemRows];
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}

      {isManager ? (
        <div className="mt-4 space-y-4">
          <article className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-700">
                {catalogImporting ? "Importando..." : "Cargar inventario (.txt/.csv/.xlsx/.xls)"}
                <input
                  type="file"
                  accept=".txt,.csv,.xlsx,.xls"
                  className="hidden"
                  disabled={catalogImporting}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) {
                      void importCatalogFromFile(file);
                    }
                    event.currentTarget.value = "";
                  }}
                />
              </label>
              <p className="text-xs text-slate-600">Catalogo actual: {catalog.length} materiales</p>
            </div>
            {catalogImportResult ? <p className="mt-2 text-xs text-slate-600">{catalogImportResult}</p> : null}
          </article>

          <div className="flex flex-wrap gap-2">
            {orderedTugs.map((tug) => {
              const active = tug === activeManagerTug;
              return (
                <button
                  key={tug}
                  type="button"
                  onClick={() => setActiveManagerTug(tug)}
                  className={`rounded-xl border px-4 py-2 text-sm font-semibold transition ${
                    active
                      ? "border-blue-600 bg-blue-600 text-white"
                      : "border-slate-300 bg-white text-slate-700 hover:border-blue-300 hover:text-blue-700"
                  }`}
                >
                  {tug}
                </button>
              );
            })}
          </div>

          {activeManagerTug ? (
            <article className="rounded-xl border border-slate-200 p-4">
              <h3 className="text-base font-bold text-slate-900 mb-3">{activeManagerTug}</h3>

              <div className="flex flex-wrap gap-2 mb-3">
                {purchaseGroupOrder.map((purchaseGroup) => {
                  const isActive = activePurchaseGroup === purchaseGroup;
                  const total = groupedRequests[activeManagerTug]?.[purchaseGroup]?.length ?? 0;

                  return (
                    <button
                      key={`${activeManagerTug}-${purchaseGroup}`}
                      type="button"
                      onClick={() =>
                        setActivePurchaseGroupByTug((prev) => ({
                          ...prev,
                          [activeManagerTug]: purchaseGroup,
                        }))
                      }
                      className={`rounded-xl px-3 py-2 text-sm font-semibold transition ${
                        isActive
                          ? "bg-blue-600 text-white"
                          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                      }`}
                    >
                      {purchaseGroupLabel[purchaseGroup]} ({total})
                    </button>
                  );
                })}
              </div>

              {!activePurchaseGroup ? (
                <p className="text-sm text-slate-500">Selecciona un grupo de compra para ver los pedidos.</p>
              ) : null}

              {activePurchaseGroup && activePurchaseGroupItems.length > 0 ? (
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-sm">
                    <thead className="border-b border-slate-200 bg-slate-100">
                      <tr>
                        <th className="px-4 py-2 text-left font-semibold text-slate-900">Fecha</th>
                        <th className="px-4 py-2 text-left font-semibold text-slate-900">Quien Solicita</th>
                        <th className="px-4 py-2 text-left font-semibold text-slate-900">Material</th>
                        <th className="px-4 py-2 text-left font-semibold text-slate-900">Parte</th>
                        <th className="px-4 py-2 text-left font-semibold text-slate-900">Cantidad</th>
                        <th className="px-4 py-2 text-left font-semibold text-slate-900">Estado</th>
                        <th className="px-4 py-2 text-left font-semibold text-slate-900">No. Solicitud</th>
                        <th className="px-4 py-2 text-left font-semibold text-slate-900">Observaciones</th>
                        <th className="px-4 py-2 text-center font-semibold text-slate-900">Guardar</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activePurchaseGroupItemsByMonth.flatMap((group) => {
                        if (!activePurchaseGroup) {
                          return [];
                        }

                        const titleRow = (
                          <tr key={`month-${group.key}`} className="border-b border-slate-200 bg-slate-50">
                            <td colSpan={9} className="px-4 py-2 text-xs font-semibold text-slate-700">
                              {formatConsolidatedMonthTitle(activePurchaseGroup, group.key)}
                            </td>
                          </tr>
                        );

                        const itemRows = group.items.map((item) => {
                          const draft = draftById[item.id] ?? {
                            status: item.status,
                            materialRequestNumber: item.materialRequestNumber ?? "",
                            observations: item.observations ?? "",
                          };
                          return (
                            <tr key={item.id} className="border-b border-slate-200 hover:bg-slate-50">
                              <td className="px-4 py-3 text-slate-900">{formatDateLabel(item.sentDate)}</td>
                              <td className="px-4 py-3 text-slate-900">{item.requesterName}</td>
                              <td className="px-4 py-3 text-slate-900">{item.materialName}</td>
                              <td className="px-4 py-3 text-slate-900">{item.part || "-"}</td>
                              <td className="px-4 py-3 text-slate-900">
                                {item.quantity} {formatQuantityUnit(item.quantityUnit)}
                              </td>
                              <td className="px-4 py-3 min-w-[220px]">
                                <FriendlySelect
                                  value={draft.status}
                                  onChange={(value) =>
                                    setDraftById((prev) => ({
                                      ...prev,
                                      [item.id]: {
                                        ...(prev[item.id] ?? { status: item.status, materialRequestNumber: "", observations: "" }),
                                        status: value as MaterialRequestStatus,
                                      },
                                    }))
                                  }
                                  options={statusOptions}
                                  useFixedMenu
                                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium"
                                  menuClassName="fixed z-[220] max-h-64 min-w-[220px] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1 shadow-[0_12px_24px_rgba(15,23,42,0.18)]"
                                />
                              </td>
                              <td className="px-4 py-3 min-w-[120px]">
                                <input
                                  type="text"
                                  value={draft.materialRequestNumber}
                                  onChange={(event) =>
                                    setDraftById((prev) => ({
                                      ...prev,
                                      [item.id]: {
                                        ...(prev[item.id] ?? { status: item.status, materialRequestNumber: "", observations: "" }),
                                        materialRequestNumber: event.target.value,
                                      },
                                    }))
                                  }
                                  placeholder="No. solicitud"
                                  className="rounded-lg border border-slate-200 px-2 py-1 text-xs w-full"
                                />
                              </td>
                              <td className="px-4 py-3 min-w-[200px]">
                                <input
                                  type="text"
                                  value={draft.observations}
                                  onChange={(event) =>
                                    setDraftById((prev) => ({
                                      ...prev,
                                      [item.id]: {
                                        ...(prev[item.id] ?? { status: item.status, materialRequestNumber: "", observations: "" }),
                                        observations: event.target.value,
                                      },
                                    }))
                                  }
                                  placeholder="Observaciones..."
                                  className="rounded-lg border border-slate-200 px-2 py-1 text-xs w-full"
                                />
                              </td>
                              <td className="px-4 py-3 text-center">
                                <button
                                  type="button"
                                  onClick={() => void saveTrackingUpdate(item)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2 py-1 text-xs font-semibold text-white transition hover:bg-blue-500"
                                >
                                  <Save className="h-3.5 w-3.5" />
                                  Guardar
                                </button>
                              </td>
                            </tr>
                          );
                        });

                        return [titleRow, ...itemRows];
                      })}
                    </tbody>
                  </table>
                </div>
              ) : null}

              {activePurchaseGroup && activePurchaseGroupItems.length === 0 ? (
                <p className="text-sm text-slate-500">No hay requisiciones para este grupo de compra.</p>
              ) : null}
            </article>
          ) : null}

          {!allRequests.length ? (
            <p className="text-sm text-slate-500">No hay requisiciones para gestionar.</p>
          ) : null}
        </div>
      ) : null}

      {expandedObservationPopover ? (
        <div
          data-observation-panel="true"
          className="absolute z-[260] -translate-x-1/2 rounded-xl border border-slate-200 bg-white p-3 text-left shadow-2xl"
          style={{
            top: expandedObservationPopover.top,
            left: expandedObservationPopover.left,
            width: expandedObservationPopover.width,
            maxHeight: "calc(100% - 24px)",
          }}
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-900">Observaciones</p>
            <button
              type="button"
              onClick={() => setExpandedObservationPopover(null)}
              className="rounded-md border border-slate-300 px-2 py-0.5 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              Cerrar
            </button>
          </div>
          <p className="max-h-[min(44vh,220px)] overflow-y-auto whitespace-pre-wrap rounded-lg bg-slate-50 px-2 py-2 text-xs text-slate-700">
            {expandedObservationPopover.observations}
          </p>
        </div>
      ) : null}

      {deletedRequestToast ? (
        <UndoToast
          message={`Requisicion eliminada: ${deletedRequestToast.item.materialName}`}
          icon={<Trash2 className="h-4 w-4 text-white" />}
          onUndo={() => void undoDeleteRequest()}
          onClose={closeDeletedRequestToast}
          positionClassName="fixed bottom-4 right-4 z-[60] w-[min(94vw,560px)] rounded-xl border border-slate-200 bg-slate-900/95 px-3 py-3 shadow-2xl backdrop-blur sm:bottom-6 sm:right-6 sm:px-4"
        />
      ) : null}
    </section>
  );
}
