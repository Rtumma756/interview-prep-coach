export declare const isRecord: (x: unknown) => x is Record<string, unknown>;
export declare function validPlan(p: unknown): boolean;
export declare const filterPlans: <T>(x: unknown) => T[];
export declare const filterMockSessions: <T>(x: unknown) => T[];
export declare const filterJdAnalyses: <T>(x: unknown) => T[];
export declare const asRecordMap: <T>(x: unknown) => T;
