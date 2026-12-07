import { PackageMode, SafariCategory } from '../types/safari';

interface TripHighlightsStripProps {
  onSelectHighlight: (mode: PackageMode, category: SafariCategory) => void;
}

const HIGHLIGHTS: {
  index: string;
  mode: PackageMode;
  category: SafariCategory;
  title: string;
  detail: string;
  metric: string;
}[] = [
  {
    index: '01',
    mode: 'adventures',
    category: 'Savanna Camping',
    title: 'East Africa Savanna',
    detail: 'Canvas camps across Serengeti & Maasai Mara migration corridors.',
    metric: 'Tanzania & Kenya Adventures',
  },
  {
    index: '02',
    mode: 'adventures',
    category: 'Highland Treks',
    title: 'Bwindi & Rift Treks',
    detail: 'Gorilla forests, Rwenzori bamboo trails & Virunga twin lakes.',
    metric: 'Uganda & Rwanda Adventures',
  },
  {
    index: '03',
    mode: 'trips',
    category: 'Ssese Islands',
    title: 'Ssese & Island Beaches',
    detail: 'White sand bays on Kalangala, Lutoboka & Bulago Islands.',
    metric: 'Uganda Lake Victoria Trips',
  },
  {
    index: '04',
    mode: 'trips',
    category: 'Entebbe & Kampala',
    title: 'Entebbe, Nile & Lakes',
    detail: 'Spennah, Munyonyo, Bujagali sandbanks, Nabugabo & Bunyonyi.',
    metric: 'Uganda Beach Trips',
  },
];

export function TripHighlightsStrip({ onSelectHighlight }: TripHighlightsStripProps) {
  return (
    <section
      aria-label="East Africa adventures and Uganda beach trips"
      className="max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-10 -mt-8 relative z-20"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        {HIGHLIGHTS.map((item) => (
          <button
            key={item.index}
            type="button"
            onClick={() => onSelectHighlight(item.mode, item.category)}
            className="group safari-card-hover text-left bg-white dark:bg-[#151B14] border border-[#DCE3D9] dark:border-[#2A3327] rounded-2xl p-4 sm:p-5 shadow-[0_2px_12px_rgba(24,32,23,0.05)] cursor-pointer"
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-mono text-xs font-semibold text-[#4A6B47] dark:text-[#9FC999] tabular-nums transition-transform duration-200 md:group-hover:scale-105">
                {item.index}.
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#5A6657] dark:text-[#A4B0A0] group-hover:text-[#181D17] dark:group-hover:text-white transition-all duration-200 md:group-hover:translate-x-1">
                Explore →
              </span>
            </div>
            <h2 className="mt-2 font-display text-base font-bold text-[#181D17] dark:text-[#EEF2EC] transition-colors duration-200 group-hover:text-[#2E502B] dark:group-hover:text-[#B8D8B0]">
              {item.title}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#5A6657] dark:text-[#A4B0A0]">
              {item.detail}
            </p>
            <p className="mt-3 pt-2.5 border-t border-[#EDF1EB] dark:border-[#242D22] text-xs font-semibold text-[#2E502B] dark:text-[#9FC999]">
              {item.metric}
            </p>
          </button>
        ))}
      </div>
    </section>
  );
}
