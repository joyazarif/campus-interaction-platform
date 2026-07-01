type FilterOption<T extends string> = {
  id: T;
  label: string;
};

type FilterTabsProps<T extends string> = {
  options: FilterOption<T>[];
  value: T;
  onChange: (value: T) => void;
  badgeById?: Partial<Record<T, string | number>>;
  className?: string;
};

export default function FilterTabs<T extends string>({
  options,
  value,
  onChange,
  badgeById,
  className = "",
}: FilterTabsProps<T>) {
  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          onClick={() => onChange(option.id)}
          className={`px-3 py-1.5 rounded-full text-sm border transition ${
            value === option.id
              ? "bg-blue-600 text-white border-blue-600"
              : "border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
          }`}
          >
            {option.label}
            {badgeById?.[option.id] !== undefined ? (
              <span className="rounded-full bg-black/10 px-2 py-0.5 text-xs dark:bg-white/20">
                {badgeById[option.id]}
              </span>
            ) : null}
          </button>
        ))}
      </div>
  );
}
