export const numericTransformer = {
  to: (value?: number | null): number | null => {
    if (value === undefined || value === null) return null;
    return value;
  },
  from: (value?: string | number | null): number | null => {
    if (value === undefined || value === null) return null;
    const parsed = typeof value === 'number' ? value : parseFloat(value);
    return Number.isNaN(parsed) ? null : parsed;
  },
};
