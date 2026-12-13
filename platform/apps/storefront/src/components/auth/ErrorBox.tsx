export default function ErrorBox({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="alert"
      className="text-sm text-danger bg-danger-bg border border-danger rounded px-3 py-2"
    >
      {children}
    </div>
  )
}
