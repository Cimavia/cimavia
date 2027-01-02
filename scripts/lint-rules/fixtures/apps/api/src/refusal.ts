declare class NotFoundException extends Error {
  constructor(response?: unknown, options?: unknown);
}
declare class ServiceUnavailableException extends Error {}
declare const refusal: (key: string) => object;
declare const issue: { message: string };

export function demo(id: string) {
  if (id === "a") throw new NotFoundException("Cycle introuvable"); // ✗ useNamedRefusal
  if (id === "b") throw new NotFoundException(`Cycle ${id} introuvable`); // ✗ useNamedRefusal
  if (id === "c") throw new NotFoundException("Cycle introuvable", {}); // ✗ useNamedRefusal
  if (id === "f") throw new NotFoundException({ message: "Cycle introuvable" }); // ✗ useNamedRefusal
  if (id === "g") throw new NotFoundException(); // ✗ useNamedRefusal
  if (id === "d") throw new NotFoundException(refusal("plan.cycleNotFound"));
  if (id === "e") throw new NotFoundException(issue.message);
  throw new ServiceUnavailableException("Object storage non configuré");
}
