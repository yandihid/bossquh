// =============================================================================
// KPICard.tsx v3.0 — Metric card with icon, value, subtitle, optional trend
// Premium column layout with icon on top.
// =============================================================================
import styles from './KPICard.module.css';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
export interface KPICardProps {
  title:     string;
  value:     string | number;
  subtitle?: string;
  icon:      React.ReactNode;
  color?:    'blue' | 'green' | 'amber' | 'red' | 'gray' | 'purple';
  trend?:    { value: number; label: string };
  onClick?:  () => void;
}

// ---------------------------------------------------------------------------
// Color → CSS class map
// ---------------------------------------------------------------------------
const COLOR_CLASS: Record<NonNullable<KPICardProps['color']>, string> = {
  blue:   styles.colorBlue,
  green:  styles.colorGreen,
  amber:  styles.colorAmber,
  red:    styles.colorRed,
  gray:   styles.colorGray,
  purple: styles.colorPurple,
};

const BG_CLASS: Record<NonNullable<KPICardProps['color']>, string> = {
  blue:   styles.bgBlue,
  green:  styles.bgGreen,
  amber:  styles.bgAmber,
  red:    styles.bgRed,
  gray:   styles.bgGray,
  purple: styles.bgPurple,
};

export function KPICard({
  title,
  value,
  subtitle,
  icon,
  color = 'blue',
  trend,
  onClick,
}: KPICardProps) {
  const colorClass    = COLOR_CLASS[color];
  const bgClass       = BG_CLASS[color];
  const isClickable   = !!onClick;
  const trendPositive = trend && trend.value >= 0;

  return (
    <div
      className={`${styles.card} ${isClickable ? styles.clickable : ''} ${colorClass}`}
      onClick={onClick}
      role={isClickable ? 'button' : undefined}
      tabIndex={isClickable ? 0 : undefined}
      onKeyDown={isClickable
        ? (e) => (e.key === 'Enter' || e.key === ' ') && onClick?.()
        : undefined
      }
      aria-label={isClickable ? `${title}: ${value}` : undefined}
    >
      {/* ── Top Row: Icon + Trend ── */}
      <div className={styles.topRow}>
        <div className={`${styles.iconWrap} ${colorClass} ${bgClass}`}>
          {icon}
        </div>
        {trend && (
          <div className={`${styles.trend} ${trendPositive ? styles.trendUp : styles.trendDown}`}>
            <span>{trendPositive ? '↑' : '↓'}</span>
            <span>{trendPositive ? '+' : ''}{trend.value.toFixed(1)}%</span>
          </div>
        )}
      </div>

      {/* ── Content ── */}
      <div className={styles.content}>
        <p className={styles.title}>{title}</p>
        <p className={styles.value}>{value}</p>
        {subtitle && (
          <p className={styles.subtitle}>{subtitle}</p>
        )}
      </div>
    </div>
  );
}
