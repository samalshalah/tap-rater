export function CatalogLoading({ label }: { label: string }) {
  return <div className="tr-container min-h-screen py-8" role="status" aria-label={label}>
    <span className="sr-only">{label}</span>
    <div aria-hidden="true">
      <div className="h-64 rounded-xl border border-line bg-soft" />
      <div className="mt-10 grid grid-cols-2 gap-5 lg:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map(item => <div key={item} className="h-72 rounded-xl border border-line bg-soft" />)}
      </div>
    </div>
  </div>;
}
