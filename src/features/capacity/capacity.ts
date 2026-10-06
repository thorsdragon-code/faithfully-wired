export const capacityOptions = [
  { id: 'very-little', label: 'Very little' },
  { id: 'can-engage', label: 'I can engage' },
  { id: 'go-deeper', label: 'I want to go deeper' },
] as const;

export type Capacity = (typeof capacityOptions)[number]['id'];

export function isCapacity(value: unknown): value is Capacity {
  return capacityOptions.some((option) => option.id === value);
}
