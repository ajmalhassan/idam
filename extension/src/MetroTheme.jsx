import { Theme } from '@pane-ui/react';
import { accentColor, foreground, readableAccent, mutedColor, surfaceColor } from './appearance.js';
export function MetroTheme({ accent, settings, children }) {
  const color = accentColor(settings || { accent }),
    background = settings?.background || '#09090b',
    ink = foreground(background);
  return (
    <Theme
      mode="dark"
      accent={accent === 'teal' ? 'green' : accent}
      data-metro-accent={accent}
      className={`metro-start ${settings ? 'personalized density-' + settings.density : ''}`}
      style={
        settings
          ? {
              '--wp-accent': color,
              '--wp-accent-text': readableAccent(color, background),
              '--wp-on-accent': foreground(color),
              '--idam-accent': color,
              '--idam-background': background,
              '--wp-surface': surfaceColor(background),
              '--idam-priority': surfaceColor(background, color, 0.12),
              '--idam-foreground': ink,
              '--idam-muted': mutedColor(background),
            }
          : undefined
      }
    >
      {children}
    </Theme>
  );
}
