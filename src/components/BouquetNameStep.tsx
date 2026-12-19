import { theme } from "@/lib/theme";
import { useState } from "react";

export function BouquetNameStep({ onBack, onContinue }: {
  onBack: () => void;
  onContinue: (name: string) => void;
}) {
  const [editedName, setEditedName] = useState("");

  return (
    <form className="grid gap-4 overflow-y-auto p-5 sm:p-6" onSubmit={event => {
      event.preventDefault();
      onContinue(editedName.trim());
    }}>
      <h2 id="save-modal-title" className="text-xl font-medium">Want to give your {theme.itemName} a name?</h2>
      <input aria-labelledby="save-modal-title" className="bouquet-field" maxLength={200} placeholder={theme.title} value={editedName}
        onChange={event => setEditedName(event.target.value)} />
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={onBack} className="rounded-lg px-4 py-3 text-black/60 hover:bg-black/5 hover:text-black">Back</button>
        <button type="submit" className="rounded-lg bg-[var(--action-color,#DB234F)] px-5 py-3 font-medium text-white">Continue</button>
      </div>
    </form>
  );
}
