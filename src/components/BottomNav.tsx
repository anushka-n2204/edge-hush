export type EdgeHushTab = 'presence' | 'pacts' | 'reflect';

interface BottomNavProps {
  activeTab: EdgeHushTab;
  onSelectTab: (tab: EdgeHushTab) => void;
}

export function BottomNav({ activeTab, onSelectTab }: BottomNavProps) {
  const items: Array<{ id: EdgeHushTab; label: string; icon: string }> = [
    { id: 'presence', label: 'Presence', icon: 'donut_large' },
    { id: 'pacts', label: 'Pacts', icon: 'handshake' },
    { id: 'reflect', label: 'Reflect', icon: 'insights' },
  ];

  return (
    <nav
      aria-label="Primary Navigation"
      className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-40 bg-surface-container/90 backdrop-blur-md border-t border-outline-variant px-page-margin py-2.5"
    >
      <div className="grid grid-cols-3 items-center gap-gutter-sm">
        {items.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-1 py-1 rounded-md transition-colors duration-150 ease-out cursor-pointer ${
                active
                  ? 'text-on-primary-container'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <span
                className="material-symbols-outlined text-[22px]"
                style={active ? { fontVariationSettings: "'FILL' 1" } : undefined}
                aria-hidden="true"
              >
                {item.icon}
              </span>
              <span className="font-label text-label-sm">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
