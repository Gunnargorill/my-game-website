import { ArrowLeft } from 'lucide-react';

interface PanicCoverScreenProps {
  onExitPanic: () => void;
}

export function PanicCoverScreen({ onExitPanic }: PanicCoverScreenProps) {
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <header className="border-b border-slate-200 bg-white px-6 py-4 flex items-center justify-between gap-8">
        <div className="text-lg font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          OpenCourse Reference
        </div>
        <nav className="hidden md:flex items-center gap-6 text-sm text-slate-600">
          <span>Biology 204</span>
          <span>Lecture Notes</span>
          <span>Lab Schedule</span>
          <span>Glossary</span>
        </nav>
        <button
          type="button"
          onClick={onExitPanic}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-600 transition-colors whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Return
        </button>
      </header>

      <main className="max-w-3xl mx-auto px-6 py-12 space-y-8">
        <div className="border-b border-slate-200 pb-6">
          <div className="text-xs font-medium text-slate-500">
            Module 04 · Metabolic Pathways
          </div>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            Cellular Respiration and ATP Synthesis
          </h1>
          <p className="mt-3 text-base text-slate-600 leading-relaxed">
            Summary notes covering glycolysis, pyruvate oxidation, the citric acid cycle, and oxidative phosphorylation in eukaryotic cells.
          </p>
        </div>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold text-slate-900">1. Glycolysis Overview</h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            Glycolysis occurs in the cytosol and converts a single six-carbon glucose molecule into two three-carbon pyruvate molecules. The pathway consists of an energy-investment phase consuming 2 ATP and an energy-payoff phase generating 4 ATP and 2 NADH, yielding a net gain of 2 ATP per glucose.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold text-slate-900">2. Citric Acid Cycle</h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            Inside the mitochondrial matrix, acetyl-CoA combines with oxaloacetate to form citrate. Across eight enzyme-catalyzed steps, each turn releases two CO2 molecules while reducing three NAD+ to NADH and one FAD to FADH2, along with one GTP/ATP via substrate-level phosphorylation.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold text-slate-900">3. Key Stoichiometry</h2>
          <div className="border border-slate-200 rounded-lg overflow-hidden bg-white">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2.5 px-4 font-medium">Stage</th>
                  <th className="py-2.5 px-4 font-medium">Location</th>
                  <th className="py-2.5 px-4 font-medium text-right">Net ATP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-700">
                <tr>
                  <td className="py-2.5 px-4">Glycolysis</td>
                  <td className="py-2.5 px-4">Cytosol</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">2</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4">Citric Acid Cycle</td>
                  <td className="py-2.5 px-4">Mitochondrial Matrix</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">2</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4">Oxidative Phosphorylation</td>
                  <td className="py-2.5 px-4">Inner Membrane</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">26–28</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
