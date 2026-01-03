declare module "@playwright/test" {
  export type APIRequestContext = {
    get: (url: string, options?: any) => Promise<{ ok(): boolean; json(): Promise<any> }>
  }
  export type TestFixtures = { request: APIRequestContext }
  export function test(name: string, fn: (fixtures: TestFixtures) => any): void
  export function expect(value: any): { toBe(value: any): void; toBeTruthy(): void }
}
