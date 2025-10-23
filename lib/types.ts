export type Verdict = "Real" | "Fake";

export interface ModelOutput {
  verdict: Verdict;                // คำตัดสิน
  confidence: number;              // 0..1
  reasons: string[];               // สาเหตุแบบสั้นๆ
  suggestedChecks?: string[];      // แนะนำสิ่งที่ควรตรวจข้าม (เช่น แหล่งข่าว/คำหลัก)
}

export interface ApiResult {
  verdict?: Verdict;
  confidence?: number;
  reasons?: string[];
  suggestedChecks?: string[];
  decisionSource?: "model";
  model?: { name: string };
  meta?: {
    userInput: string;
    model?: string;
  };
  error?: string;
  detail?: string;
}
