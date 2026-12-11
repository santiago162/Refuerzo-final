function createCircuitBreaker(action, { threshold = 3, resetAfterMs = 30_000 } = {}) {
  let failures = 0;
  let openedAt = 0;
  return async (...args) => {
    if (failures >= threshold) {
      if (Date.now() - openedAt < resetAfterMs) throw new Error('Circuito de API externa abierto');
      failures = 0;
    }
    try {
      const result = await action(...args);
      failures = 0;
      return result;
    } catch (error) {
      failures += 1;
      if (failures >= threshold) openedAt = Date.now();
      throw error;
    }
  };
}

module.exports = createCircuitBreaker;
