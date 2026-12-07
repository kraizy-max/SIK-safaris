const PILLARS = [
  {
    number: '01.',
    title: 'East Africa Savanna & Forest Camps',
    description:
      'From Serengeti and Maasai Mara migration corridors to Uganda’s misty Bwindi rainforest, we keep camp capacities intimate at 6–10 guests.',
    proof: 'Average camp size: 8 guests maximum',
  },
  {
    number: '02.',
    title: 'Uganda Beach & Island Escapes',
    description:
      'Discover Uganda’s freshwater coastlines—from Ssese Island white sands and Bulago coves to Entebbe, Bujagali Nile bends, Nabugabo, and Lake Bunyonyi.',
    proof: '8 curated Ugandan lakeside & island beach routes',
  },
  {
    number: '03.',
    title: 'Certified East African Guides',
    description:
      'Every expedition is led by veteran local trackers and boat captains from Uganda, Tanzania, Kenya, and Rwanda with transparent conservation fees included.',
    proof: '18+ years guiding across East Africa',
  },
];

export function AboutSection() {
  return (
    <section
      id="about-section"
      aria-label="About SIK Safaris"
      className="max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-10 pt-14"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
        <div className="lg:col-span-5">
          <h2
            className="font-display text-2xl sm:text-3xl font-bold text-[#181D17] dark:text-[#EEF2EC] tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            Built for East African adventures and Uganda’s quiet shores.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#4C5849] dark:text-[#A4B0A0]">
            SIK Safaris crafts small-group wildlife adventures across Uganda, Tanzania, Kenya, and Rwanda alongside relaxed beach trips across Uganda’s islands, peninsulas, and crater lakes.
          </p>

          <dl className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 pt-6 border-t border-[#DCE3D9] dark:border-[#242D22]">
            <div>
              <dt className="text-xs font-medium text-[#5A6657] dark:text-[#A4B0A0]">
                East Africa Hubs
              </dt>
              <dd className="mt-1 font-display text-lg sm:text-xl font-bold text-[#181D17] dark:text-[#EEF2EC]">
                Kampala · Arusha · Nairobi
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-[#5A6657] dark:text-[#A4B0A0]">
                Guest Satisfaction
              </dt>
              <dd className="mt-1 font-display text-lg sm:text-xl font-bold text-[#181D17] dark:text-[#EEF2EC] tabular-nums">
                4.9 / 5 across 420+ trips
              </dd>
            </div>
          </dl>
        </div>

        <div className="lg:col-span-7 divide-y divide-[#DCE3D9] dark:divide-[#242D22] bg-white dark:bg-[#151B14] border border-[#DCE3D9] dark:border-[#2A3327] rounded-2xl overflow-hidden">
          {PILLARS.map((pillar) => (
            <div
              key={pillar.number}
              className="group px-4 sm:px-7 py-5 sm:py-6 transition-colors duration-200 md:hover:bg-[#F8FAF7] dark:md:hover:bg-[#1B2219]"
            >
              <div className="flex items-baseline gap-2.5 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] md:group-hover:translate-x-1">
                <span className="font-mono text-xs font-semibold text-[#4A6B47] dark:text-[#9FC999] tabular-nums">
                  {pillar.number}
                </span>
                <h3 className="font-display text-base sm:text-lg font-bold text-[#181D17] dark:text-[#EEF2EC]">
                  {pillar.title}
                </h3>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[#4C5849] dark:text-[#A4B0A0]">
                {pillar.description}
              </p>
              <p className="mt-2.5 text-xs font-semibold text-[#2E502B] dark:text-[#9FC999]">
                {pillar.proof}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
