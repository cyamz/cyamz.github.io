// tessera-tools.mjs 的类型声明（Astro 的 TS 检查不从 .mjs 的 JSDoc 推类型）。
export interface TesseraTool {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly english: string;
  readonly tagline: string;
  readonly description: string;
  readonly highlights: readonly string[];
  readonly operations: readonly string[];
  readonly keywords: readonly string[];
  readonly examples?: readonly { readonly label: string; readonly query: string }[];
}
export interface WebAvailability {
  tag: string;
  sourceSha?: string;
  plugins: Record<string, { state: string }>;
  operations: Record<string, { state: string }>;
  features?: Record<string, { state: string }>;
}
export const tesseraAppUrl: string;
export const tesseraTools: readonly TesseraTool[];
export const operationNames: Readonly<Record<string, string>>;
export function availableTools(tools: readonly TesseraTool[], availability: WebAvailability | null): TesseraTool[];
export function availableOperations(tool: TesseraTool, availability: WebAvailability | null): string[];
export function deepLinkSupported(availability: WebAvailability | null): boolean;
export function deepLink(tool: TesseraTool, query?: string): string;
