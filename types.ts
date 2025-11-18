export interface FormattedResponse {
  rawOutput: string;
  cleanText: string;
}

export interface HistoryItem {
  id: string;
  preview: string;
  fullText: string;
  timestamp: number;
}

export enum ViewMode {
  EDITOR = 'EDITOR',
  HISTORY = 'HISTORY'
}