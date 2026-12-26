export interface Target {
  readonly environmentId: string;
  readonly threadId: string;
}

/** The thread in the address, which the desktop app keeps in the hash. */
export const readAddress = (): Target | undefined => {
  const address = location.hash === "" ? location.pathname : location.hash.slice(1);
  const [, environmentId, threadId] = address.split(/[/?]/);
  // T3 throws an error for an empty name.
  if (!environmentId || !threadId) return undefined;
  try {
    return { environmentId: decodeURIComponent(environmentId), threadId: decodeURIComponent(threadId) };
  } catch {
    return undefined;
  }
};
