/**
 * ApexCharts palette keeps the current light theme and restores the original dark theme.
 */
export function getChartPalette(resolvedTheme: 'light' | 'dark') {
  const isDark = resolvedTheme === 'dark';

  return {
    // Previous palette retained: #ffba00, #6d9773, #bb8a52, #d9a146, #0c3b2e.
    colors: isDark
      // ? ['#e58025', '#c982b1', '#7fba7a', '#edb66e', '#de612e']
      ? ['#029934', '#d6c09e', '#7fba7a', '#edb66e', '#de612e']
      // : ['#4b0618', '#d6c09e', '#2c1b12', '#bb8a52'],
      : ['#029934', '#4287f5', '#2c1b12', '#bb8a52'],
    gridColor: isDark
      ? 'rgba(255, 255, 255, 0.08)'
      : 'rgba(44, 27, 18, 0.12)',
    labelColor: isDark
      ? 'rgba(255, 255, 255, 0.68)'
      : 'rgba(44, 27, 18, 0.64)',
    tooltipTheme: resolvedTheme,
  };
}
