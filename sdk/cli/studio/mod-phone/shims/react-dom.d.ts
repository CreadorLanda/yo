declare module 'react-dom/client' {
  export function createRoot(at: Element): { render(what: import('react').ReactNode): void };
}
