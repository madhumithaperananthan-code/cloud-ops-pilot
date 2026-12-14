import { Download, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { downloadText } from "@/services/api";

export const ReportDialog = ({ report, onClose }) => (
  <Dialog open={Boolean(report)} onOpenChange={(o) => !o && onClose()}>
    <DialogContent data-testid="report-dialog" className="max-h-[90vh] sm:max-w-3xl">
      <DialogHeader><DialogTitle>Post-incident report</DialogTitle></DialogHeader>
      {report && (
        <>
          <pre data-testid="report-content" className="print-area scroll-thin max-h-[60vh] overflow-auto whitespace-pre-wrap rounded bg-slate-950 p-4 font-mono text-xs leading-5 text-slate-300">{report.markdown}</pre>
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => window.print()} data-testid="report-print-button"><Printer className="mr-1 h-3.5 w-3.5" />Print</Button>
            <Button size="sm" onClick={() => downloadText(report.fileName, report.markdown)} data-testid="post-mortem-export-button"><Download className="mr-1 h-3.5 w-3.5" />Download .md</Button>
          </div>
        </>
      )}
    </DialogContent>
  </Dialog>
);
