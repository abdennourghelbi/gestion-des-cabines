import { useState, useEffect } from 'react';
import { DollarSign, TrendingUp, TrendingDown, AlertCircle, Plus, X, BarChart as BarChartIcon, PieChart as PieChartIcon } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell, Legend as PieLegend } from 'recharts';
import { getFinanceStats, getDepenses, createDepense } from '../api/appointments';

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#a29bfe', '#fd79a8'];

interface FinanceData {
  total_income: number;
  total_expenses: number;
  total_outstanding_debts: number;
  net_profit: number;
  pie_chart_data: { name: string; value: number }[];
  recent_transactions: any[];
  debts_list: any[];
  depenses_list: any[];
}

export default function FinanceView({ userRole }: { userRole: string }) {
  const [data, setData] = useState<FinanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [showDepenseModal, setShowDepenseModal] = useState(false);
  const [targetMonth, setTargetMonth] = useState(new Date().getMonth() + 1);
  const [targetYear, setTargetYear] = useState(new Date().getFullYear());
  const [depenseForm, setDepenseForm] = useState({ titre: '', categorie: 'PROTHESISTE', montant: '' });

  const fetchData = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) return;
      if (userRole === 'MEDECIN') {
        const stats = await getFinanceStats(token, targetMonth, targetYear);
        setData(stats);
      } else {
        const depenses = await getDepenses(token);
        setData({
          total_income: 0,
          total_expenses: 0,
          total_outstanding_debts: 0,
          net_profit: 0,
          pie_chart_data: [],
          recent_transactions: [],
          debts_list: [],
          depenses_list: depenses,
        });
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [targetMonth, targetYear, userRole]);

  const handleCreateDepense = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) return;
      await createDepense({
        titre: depenseForm.titre,
        categorie: depenseForm.categorie,
        montant: parseFloat(depenseForm.montant),
      }, token);
      setShowDepenseModal(false);
      setDepenseForm({ titre: '', categorie: 'PROTHESISTE', montant: '' });
      fetchData();
    } catch (err) {
      alert('Erreur lors de l\'ajout de la dépense');
    }
  };

  if (loading || !data) {
    return <div className="p-8 text-center text-gray-500">Chargement des données financières…</div>;
  }

  const barData = [{ name: 'Ce Mois', Revenus: data.total_income, Dépenses: data.total_expenses }];

  return (
    <div className="p-6 animate-fade-in">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-semibold text-gray-800">Tableau de bord financier</h1>
        <button className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:shadow-lg transition" onClick={() => setShowDepenseModal(true)}>
          <Plus size={16} /> Ajouter une dépense
        </button>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <div className="glass-card p-4 border-l-4 border-green-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">Revenus (Total) </p>
              <h3 className="text-xl font-bold text-gray-800">{data.total_income} DA</h3>
            </div>
            <div className="p-2 bg-green-100 rounded-full text-green-600">
              <DollarSign size={20} />
            </div>
          </div>
        </div>
        <div className="glass-card p-4 border-l-4 border-red-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">Dépenses (Total)</p>
              <h3 className="text-xl font-bold text-gray-800">{data.total_expenses} DA</h3>
            </div>
            <div className="p-2 bg-red-100 rounded-full text-red-600">
              <TrendingDown size={20} />
            </div>
          </div>
        </div>
        <div className="glass-card p-4 border-l-4 border-blue-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">Bénéfice Net</p>
              <h3 className={`text-xl font-bold ${data.net_profit >= 0 ? 'text-green-600' : 'text-red-600'}`}> {data.net_profit} DA</h3>
            </div>
            <div className="p-2 bg-blue-100 rounded-full text-blue-600">
              <TrendingUp size={20} />
            </div>
          </div>
        </div>
        <div className="glass-card p-4 border-l-4 border-yellow-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">Dettes Patients</p>
              <h3 className="text-xl font-bold text-gray-800">{data.total_outstanding_debts} DA</h3>
            </div>
            <div className="p-2 bg-yellow-100 rounded-full text-yellow-600">
              <AlertCircle size={20} />
            </div>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <div className="glass-card p-4">
          <h3 className="text-lg font-semibold mb-4 text-gray-700">Revenus vs Dépenses</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={barData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Bar dataKey="Revenus" fill="#34D399" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Dépenses" fill="#EF4444" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="glass-card p-4">
          <h3 className="text-lg font-semibold mb-4 text-gray-700">Répartition du revenu par motif</h3>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={data.pie_chart_data.length > 0 ? data.pie_chart_data : [{ name: 'Aucun', value: 1 }]}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={100}
                paddingAngle={5}
                dataKey="value"
              >
                {(data.pie_chart_data.length > 0 ? data.pie_chart_data : [{ name: 'Aucun', value: 1 }]).map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(value) => `${value} DA`} />
              <PieLegend />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Tables */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Dettes Patients */}
        <div className="glass-card p-4 overflow-auto max-h-80">
          <h3 className="text-lg font-semibold mb-4 text-gray-700">Dettes Patients</h3>
          <table className="w-full table-auto">
            <thead className="bg-gray-100">
              <tr>
                <th className="p-2 text-left text-sm font-medium text-gray-600">Patient</th>
                <th className="p-2 text-left text-sm font-medium text-gray-600">Motif</th>
                <th className="p-2 text-left text-sm font-medium text-gray-600">Reste à payer</th>
              </tr>
            </thead>
            <tbody>
              {data.debts_list.length === 0 ? (
                <tr>
                  <td colSpan={3} className="p-2 text-center text-gray-500">Aucune dette en cours.</td>
                </tr>
              ) : (
                data.debts_list.map((d: any) => (
                  <tr key={d.id} className="border-b border-gray-200">
                    <td className="p-2">{d.patient}</td>
                    <td className="p-2">{d.motif}</td>
                    <td className="p-2 font-bold text-red-600">{d.reste} DA</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {/* Dépenses du mois */}
        <div className="glass-card p-4 overflow-auto max-h-80">
          <h3 className="text-lg font-semibold mb-4 text-gray-700">Dépenses du mois</h3>
          <table className="w-full table-auto">
            <thead className="bg-gray-100">
              <tr>
                <th className="p-2 text-left text-sm font-medium text-gray-600">Date</th>
                <th className="p-2 text-left text-sm font-medium text-gray-600">Catégorie</th>
                <th className="p-2 text-left text-sm font-medium text-gray-600">Titre</th>
                <th className="p-2 text-left text-sm font-medium text-gray-600">Montant</th>
              </tr>
            </thead>
            <tbody>
              {data.depenses_list.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-2 text-center text-gray-500">Aucune dépense ce mois-ci.</td>
                </tr>
              ) : (
                data.depenses_list.map((d: any) => (
                  <tr key={d.id} className="border-b border-gray-200">
                    <td className="p-2">{d.date}</td>
                    <td className="p-2"><span className="badge bg-gray-200 text-gray-800 px-2 py-1 rounded">{d.categorie}</span></td>
                    <td className="p-2">{d.titre}</td>
                    <td className="p-2 font-bold text-red-600">{d.montant} DA</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Depense Modal */}
      {showDepenseModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={() => setShowDepenseModal(false)}>
          <div className="glass-card w-96 p-6 relative" onClick={e => e.stopPropagation()}>
            <button className="absolute top-4 right-4 text-gray-600 hover:text-gray-800" onClick={() => setShowDepenseModal(false)}>
              <X size={20} />
            </button>
            <h2 className="text-xl font-semibold mb-4">Ajouter une dépense</h2>
            <form onSubmit={handleCreateDepense}>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">Catégorie</label>
                <select className="w-full border rounded p-2" value={depenseForm.categorie} onChange={e => setDepenseForm({ ...depenseForm, categorie: e.target.value })}>
                  <option value="PROTHESISTE">Prothésiste</option>
                  <option value="MATERIEL">Matériel / Consommables</option>
                  <option value="LOYERS_FACTURES">Loyers / Factures</option>
                  <option value="AUTRES">Autres</option>
                </select>
              </div>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">Titre / Description</label>
                <input type="text" className="w-full border rounded p-2" value={depenseForm.titre} onChange={e => setDepenseForm({ ...depenseForm, titre: e.target.value })} required />
              </div>
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-1">Montant (DA)</label>
                <input type="number" className="w-full border rounded p-2" value={depenseForm.montant} onChange={e => setDepenseForm({ ...depenseForm, montant: e.target.value })} required />
              </div>
              <button type="submit" className="w-full bg-primary-600 text-white py-2 rounded hover:shadow-lg transition flex items-center justify-center gap-2">
                <Plus size={16} /> Enregistrer
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// Helper glass-card styling (Tailwind utilities can be extended in CSS if needed)
// .glass-card { @apply bg-white bg-opacity-70 backdrop-filter backdrop-blur-lg rounded-xl shadow border border-gray-200; }
