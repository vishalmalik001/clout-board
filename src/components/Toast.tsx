export interface ToastMessage {
  id: number;
  text: string;
}

/** The live region always exists so screen readers announce changes reliably. */
export function Toast({ message }: { message: ToastMessage | null }) {
  return (
    <div className="toast-region" role="status" aria-live="polite">
      {message && (
        <div className="toast" key={message.id}>
          {message.text}
        </div>
      )}
    </div>
  );
}
