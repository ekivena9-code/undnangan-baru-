import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';

export interface AdminTabOption<T extends string> {
  id: T;
  label: ReactNode;
}

export function AdminTabs<T extends string>({
  ariaLabel,
  idPrefix,
  items,
  value,
  onChange,
  className = '',
}: {
  ariaLabel: string;
  idPrefix: string;
  items: readonly AdminTabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  const selectedTabRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    selectedTabRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [value]);

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    let nextIndex: number;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % items.length;
    else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + items.length) % items.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = items.length - 1;
    else return;

    event.preventDefault();
    onChange(items[nextIndex].id);
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[nextIndex]?.focus();
  };

  return (
    <div className={`adm-tabs ${className}`.trim()} role="tablist" aria-label={ariaLabel}>
      {items.map((item, index) => {
        const selected = value === item.id;
        return (
          <button
            key={item.id}
            ref={selected ? selectedTabRef : undefined}
            type="button"
            role="tab"
            id={`${idPrefix}-tab-${item.id}`}
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            className={selected ? 'is-active' : undefined}
            onClick={() => onChange(item.id)}
            onKeyDown={(event) => onKeyDown(event, index)}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}