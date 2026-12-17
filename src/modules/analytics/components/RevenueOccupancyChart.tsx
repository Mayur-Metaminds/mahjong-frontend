import Chart from 'react-apexcharts';
import { useAppSelector } from '@/app/hooks';
import { resolveTheme } from '@/lib/theme/themeSlice';
import { getChartPalette } from '@/lib/theme/chartPalette';
import {
  OVERVIEW_CHART_CATEGORIES,
  OVERVIEW_CHART_SERIES,
} from '@/utils/data/dashboard/overview/chartsData';

export default function RevenueOccupancyChart() {
  const mode = useAppSelector((state) => state.theme.mode);
  const resolved = resolveTheme(mode);
  const palette = getChartPalette(resolved);

  return (
    <Chart
      type="area"
      height={280}
      series={OVERVIEW_CHART_SERIES}
      options={{
        chart: {
          toolbar: { show: false },
          background: 'transparent',
          fontFamily: 'var(--font-sans)',
        },
        colors: palette.colors,
        dataLabels: { enabled: false },
        stroke: { curve: 'smooth', width: 2.5 },
        fill: {
          type: 'gradient',
          gradient: { opacityFrom: 0.7, opacityTo: 0.02 },
        },
        grid: { borderColor: palette.gridColor },
        xaxis: {
          categories: OVERVIEW_CHART_CATEGORIES,
          labels: { style: { colors: palette.labelColor } },
        },
        yaxis: {
          labels: { style: { colors: palette.labelColor } },
        },
        legend: {
          labels: { colors: palette.labelColor },
        },
        tooltip: { theme: palette.tooltipTheme },
      }}
    />
  );
}
