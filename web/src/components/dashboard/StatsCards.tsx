import { FolderOpen, Rss, Newspaper } from "lucide-react";

interface StatsCardsProps {
  topicCount: number;
  sourceCount: number;
  digestCount: number;
}

export function StatsCards({ topicCount, sourceCount, digestCount }: StatsCardsProps) {
  const stats = [
    { label: "Topics", value: topicCount, icon: FolderOpen },
    { label: "Sources", value: sourceCount, icon: Rss },
    { label: "Digests", value: digestCount, icon: Newspaper },
  ];

  return (
    <div className="grid grid-cols-3 gap-3">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="border-border rounded-lg border p-3 text-center"
        >
          <stat.icon className="text-muted-foreground mx-auto h-5 w-5" />
          <p className="mt-1 text-2xl font-semibold">{stat.value}</p>
          <p className="text-muted-foreground text-xs">{stat.label}</p>
        </div>
      ))}
    </div>
  );
}
