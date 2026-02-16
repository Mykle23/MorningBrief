import { SourcePlugin } from "./plugin.interface.js";
import { YouTubePlugin } from "./youtube/youtube.plugin.js";
import { logger } from "../utils/logger.js";

// ─── Plugin Registry ───────────────────────────────────

const plugins: Map<string, SourcePlugin> = new Map([
  ["youtube", new YouTubePlugin()],
]);

export function registerPlugin(plugin: SourcePlugin): void {
  plugins.set(plugin.name, plugin);
  logger.info(
    { pluginName: plugin.name, displayName: plugin.displayName },
    `Registered plugin: ${plugin.name}`,
  );
}

export function getPlugin(pluginName: string): SourcePlugin | undefined {
  return plugins.get(pluginName);
}

export function getAllPlugins(): SourcePlugin[] {
  return Array.from(plugins.values());
}

// ─── Initialize all plugins on import ───────────────────────

getAllPlugins().forEach((plugin) => {
  logger.info(
    { pluginName: plugin.name },
    `Plugin loaded: ${plugin.displayName} (${plugin.name})`,
  );
});
