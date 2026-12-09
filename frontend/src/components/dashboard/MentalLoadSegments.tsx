export function MentalLoadSegments({
  level,
  compact = false,
}: {
  level: number;
  compact?: boolean;
}) {
  const palette = ['#84B597', '#4A8276', '#D9A05B', '#D08367', '#B85A4B'];
  return (
    <span className="inline-flex items-center gap-1" aria-label={`Beban mental ${level} dari 5`}>
      {[1, 2, 3, 4, 5].map((index) => (
        <span
          key={index}
          className={`${compact ? 'h-1.5 w-5' : 'h-1.5 w-6'} rounded-full`}
          style={{
            backgroundColor: index <= level ? palette[index - 1] : '#E3ECE9',
          }}
        />
      ))}
    </span>
  );
}
