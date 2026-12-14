import { useState } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader, Panel } from "@/components/common/PageHeader";
import { AsyncView } from "@/components/common/States";
import { ActivityList } from "@/components/common/ActivityList";
import { useFetch } from "@/hooks/useFetch";

const TYPES = ["all", "incident", "service", "config", "log", "deployment", "user", "system"];

export default function ActivityPage() {
  const [type, setType] = useState("all");
  const { data, loading, error, reload } = useFetch(`/activity?limit=150${type === "all" ? "" : `&entityType=${type}`}`);
  return (
    <>
      <PageHeader index="audit" title="Activity History" description="Every important action: who did what, and when." />
      <Tabs value={type} onValueChange={setType} className="mb-6">
        <TabsList className="flex-wrap">{TYPES.map((t) => <TabsTrigger key={t} value={t} data-testid={`activity-filter-${t}`}>{t}</TabsTrigger>)}</TabsList>
      </Tabs>
      <Panel>
        <AsyncView data={data} loading={loading} error={error} onRetry={reload}>{(d) => <ActivityList items={d.activity} />}</AsyncView>
      </Panel>
    </>
  );
}
