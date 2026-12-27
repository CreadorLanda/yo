type Hear = (...given: never[]) => void;

/** Who hears what. What breaks in the game's own hands is told as any other error, and holds nothing back here. */
export function hearing() {
  const all: { [event: string]: Set<Hear> } = {};
  return {
    on(event: string, hear: Hear) {
      const those = (all[event] ??= new Set());
      those.add(hear);
      return () => those.delete(hear);
    },
    /** Answers with how many heard it. */
    tell(event: string, ...given: unknown[]) {
      all[event]?.forEach((hear) => {
        try {
          hear(...(given as never[]));
        } catch (error) {
          setTimeout(() => {
            throw error;
          });
        }
      });
      return all[event]?.size;
    },
  };
}
