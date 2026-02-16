import { useState } from "react";
import { X, Youtube, CheckCircle, AlertCircle, Loader2 } from "lucide-react";
import {
  useValidateSource,
  useSubscribeToSource,
} from "@/lib/hooks/use-sources";

interface AddSourceDialogProps {
  onClose: () => void;
  onSourceAdded: (sourceId: string) => void;
}

export function AddSourceDialog({ onClose, onSourceAdded }: AddSourceDialogProps) {
  const [input, setInput] = useState("");
  const validate = useValidateSource();
  const subscribe = useSubscribeToSource();

  const handleValidate = () => {
    if (!input.trim()) return;
    validate.mutate({ pluginName: "youtube", input: input.trim() });
  };

  const handleAdd = () => {
    if (!validate.data?.isValid) return;

    subscribe.mutate(
      {
        pluginName: "youtube",
        externalId: validate.data.externalId!,
        displayName: validate.data.name!,
        thumbnail: validate.data.thumbnail,
      },
      {
        onSuccess: (source) => {
          onSourceAdded(source.id);
        },
      },
    );
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (validate.data?.isValid) {
        handleAdd();
      } else {
        handleValidate();
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-background border-border w-full max-w-md rounded-lg border p-6 shadow-lg">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Add Source</h2>
          <button
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground rounded p-1"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium">
              YouTube Channel ID or URL
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  validate.reset();
                }}
                onKeyDown={handleKeyDown}
                placeholder="UCsBjURrPoezykLs9EqgamOA"
                className="border-border bg-background flex-1 rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                autoFocus
              />
              <button
                onClick={handleValidate}
                disabled={!input.trim() || validate.isPending}
                className="border-border rounded-md border px-3 py-2 text-sm font-medium transition-colors hover:bg-accent disabled:opacity-50"
              >
                {validate.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "Validate"
                )}
              </button>
            </div>
          </div>

          {validate.data?.isValid && (
            <div className="flex items-center gap-2 rounded-md bg-green-50 p-3 text-sm text-green-800">
              <CheckCircle className="h-4 w-4 shrink-0" />
              <div className="flex items-center gap-2">
                {validate.data.thumbnail ? (
                  <img src={validate.data.thumbnail} className="h-6 w-6 rounded-full" />
                ) : (
                  <Youtube className="h-4 w-4 text-red-500" />
                )}
                <span className="font-medium">{validate.data.name}</span>
              </div>
            </div>
          )}

          {validate.data && !validate.data.isValid && (
            <div className="flex items-center gap-2 rounded-md bg-red-50 p-3 text-sm text-red-800">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{validate.data.error}</span>
            </div>
          )}

          {validate.isError && (
            <p className="text-sm text-destructive">
              {validate.error.message}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <button
              onClick={onClose}
              className="border-border rounded-md border px-4 py-2 text-sm transition-colors hover:bg-accent"
            >
              Cancel
            </button>
            <button
              onClick={handleAdd}
              disabled={!validate.data?.isValid || subscribe.isPending}
              className="bg-primary text-primary-foreground rounded-md px-4 py-2 text-sm font-medium transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              {subscribe.isPending ? "Adding..." : "Add Source"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
