import { toast } from 'react-hot-toast';
import { useState, useEffect } from 'react';
import { 
  DollarSign, 
  TrendingUp, 
  TrendingDown, 
  AlertCircle, 
  Plus, 
  X 
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';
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

export default function FinanceDashboard({ userRole }: { userRole: string }) {
  const [data, setData] = useState<FinanceData | null>(null);
  const [loading, setLoading] = useState(true);
  
  // Modals and filters
  const [showDepenseModal, setShowDepenseModal] = useState(false);
  const [targetMonth, setTargetMonth] = useState(new Date().getMonth() + 1);
  const [targetYear, setTargetYear] = useState(new Date().getFullYear());

  // Depense form state
  const [depenseForm, setDepenseForm] = useState({
    titre: '',
    categorie: 'LOYER',
    montant: ''
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('clinix_access_token');
      if (!token) return;

      if (userRole === 'MEDECIN') {
        const stats = await getFinanceStats(token, targetMonth, targetYear);
        setData(stats);
      } else {
        // Secretary view: just fetch depenses
        const depenses = await getDepenses(token);
        setData({
          total_income: 0,
          total_expenses: 0,
          total_outstanding_debts: 0,
          net_profit: 0,
          pie_chart_data: [],
          recent_transactions: [],
          debts_list: [],
          depenses_list: depenses
        });
      }
    } catch (err) {
      console.error(err);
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
        montant: parseFloat(depenseForm.montant)
      }, token);
      setShowDepenseModal(false);
      setDepenseForm({ titre: '', categorie: 'LOYER', montant: '' });
      fetchData();
    } catch (err) {
      toast.error("Erreur lors de l'ajout de la dépense.");
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-gray-500">Chargement des données financières...</div>;
  }

  // Doctor Analytics View
  if (userRole === 'MEDECIN' && data) {
    const barData = [
      { name: 'Ce Mois', Revenus: data.total_income, Dépenses: data.total_expenses }
    ];

    return (
      <div className="finance-dashboard-container animate-fade-in p-6">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold text-gray-800">Tableau de Bord Financier</h1>
          <div className="flex space-x-4">
            <select 
              className="form-input" 
              value={targetMonth} 
              onChange={e => setTargetMonth(parseInt(e.target.value))}
            >
              {[...Array(12)].map((_, i) => (
                <option key={i+1} value={i+1}>Mois {i+1}</option>
              ))}
            </select>
            <select 
              className="form-input" 
              value={targetYear} 
              onChange={e => setTargetYear(parseInt(e.target.value))}
            >
              {[2025, 2026, 2027].map(y => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
            <button className="btn btn-primary" onClick={() => setShowDepenseModal(true)}>
              <Plus size={18} /> Ajouter Dépense
            </button>
          </div>
        </div>

        {/* SUMMARY CARDS */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="glass-panel p-6 border-l-4 border-blue-500">
            <div className="flex justify-between items-center">
              <div>
                <p className="text-sm text-gray-500 font-semibold mb-1">Revenus (Ce Mois)</p>
                <h3 className="text-2xl font-bold text-gray-800">{data.total_income} DA</h3>
              </div>
              <div className="p-3 bg-blue-100 rounded-full text-blue-600">
                <DollarSign size={24} />
              </div>
            </div>
          </div>
          
          <div className="glass-panel p-6 border-l-4 border-red-500">
            <div className="flex justify-between items-center">
              <div>
                <p className="text-sm text-gray-500 font-semibold mb-1">Dépenses (Ce Mois)</p>
                <h3 className="text-2xl font-bold text-gray-800">{data.total_expenses} DA</h3>
              </div>
              <div className="p-3 bg-red-100 rounded-full text-red-600">
                <TrendingDown size={24} />
              </div>
            </div>
          </div>

          <div className="glass-panel p-6 border-l-4 border-green-500">
            <div className="flex justify-between items-center">
              <div>
                <p className="text-sm text-gray-500 font-semibold mb-1">Bénéfice Net</p>
                <h3 className={`text-2xl font-bold ${data.net_profit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {data.net_profit} DA
                </h3>
              </div>
              <div className="p-3 bg-green-100 rounded-full text-green-600">
                <TrendingUp size={24} />
              </div>
            </div>
          </div>

          <div className="glass-panel p-6 border-l-4 border-orange-500">
            <div className="flex justify-between items-center">
              <div>
                <p className="text-sm text-gray-500 font-semibold mb-1">Dettes Patients</p>
                <h3 className="text-2xl font-bold text-gray-800">{data.total_outstanding_debts} DA</h3>
              </div>
              <div className="p-3 bg-orange-100 rounded-full text-orange-600">
                <AlertCircle size={24} />
              </div>
            </div>
          </div>
        </div>

        {/* CHARTS */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <div className="glass-panel p-6">
            <h3 className="text-lg font-bold mb-4 text-gray-700">Revenus vs Dépenses</h3>
            <div style={{ height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip cursor={{fill: 'transparent'}} />
                  <Legend />
                  <Bar dataKey="Revenus" fill="#3498db" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Dépenses" fill="#e74c3c" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="glass-panel p-6">
            <h3 className="text-lg font-bold mb-4 text-gray-700">Revenus par Acte Médical</h3>
            <div style={{ height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.pie_chart_data.length > 0 ? data.pie_chart_data : [{name: 'Aucun', value: 1}]}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {(data.pie_chart_data.length > 0 ? data.pie_chart_data : [{name: 'Aucun', value: 1}]).map((_, index) => (
                      <Cell key={`cell-${index}`} fill={data.pie_chart_data.length > 0 ? COLORS[index % COLORS.length] : '#ecf0f1'} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => `${value} DA`} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* TABLES */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="glass-panel p-6">
            <h3 className="text-lg font-bold mb-4 text-gray-700">Dettes Patients (Crédits)</h3>
            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>Patient</th>
                    <th>Motif</th>
                    <th>Reste à payer</th>
                  </tr>
                </thead>
                <tbody>
                  {data.debts_list.length === 0 && <tr><td colSpan={3} className="text-center text-gray-500">Aucune dette en cours.</td></tr>}
                  {data.debts_list.map((d: any) => (
                    <tr key={d.id}>
                      <td>{d.patient}</td>
                      <td>{d.motif}</td>
                      <td className="text-red-500 font-bold">{d.reste} DA</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="glass-panel p-6">
            <h3 className="text-lg font-bold mb-4 text-gray-700">Dépenses du mois</h3>
            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Catégorie</th>
                    <th>Titre</th>
                    <th>Montant</th>
                  </tr>
                </thead>
                <tbody>
                  {data.depenses_list.length === 0 && <tr><td colSpan={4} className="text-center text-gray-500">Aucune dépense ce mois-ci.</td></tr>}
                  {data.depenses_list.map((d: any) => (
                    <tr key={d.id}>
                      <td>{d.date}</td>
                      <td>
                        <span className="badge badge-secondary">{d.categorie}</span>
                      </td>
                      <td>{d.titre}</td>
                      <td className="text-red-500 font-bold">{d.montant} DA</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* DEPENSE MODAL */}
        {showDepenseModal && (
          <div className="modal-overlay fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="glass-panel w-96 p-6 relative">
              <button 
                className="absolute top-4 right-4 text-gray-500 hover:text-gray-700"
                onClick={() => setShowDepenseModal(false)}
              >
                <X size={20} />
              </button>
              <h2 className="text-xl font-bold mb-4">Ajouter une dépense</h2>
              <form onSubmit={handleCreateDepense}>
                <div className="form-group mb-4">
                  <label className="form-label block text-sm font-medium text-gray-700 mb-1">Catégorie</label>
                  <select 
                    className="form-input w-full border rounded p-2"
                    value={depenseForm.categorie}
                    onChange={e => setDepenseForm({...depenseForm, categorie: e.target.value})}
                  >
                    <option value="LOYER">Loyer</option>
                    <option value="FACTURES_ABONNEMENTS">Factures et Abonnements</option>
                    <option value="SALAIRES_REMUNERATIONS">Salaires et Rémunérations</option>
                    <option value="PROTHESISTE">Prothésiste / Laboratoire</option>
                    <option value="MATERIEL_CONSOMMABLES">Matériel et Consommables Médicaux</option>
                    <option value="IMPOTS_TAXES_COMPTABILITE">Impôts, Taxes et Comptabilité</option>
                    <option value="AUTRES">Autres</option>
                  </select>
                </div>
                <div className="form-group mb-4">
                  <label className="form-label block text-sm font-medium text-gray-700 mb-1">Titre / Description</label>
                  <input 
                    type="text" 
                    className="form-input w-full border rounded p-2" 
                    value={depenseForm.titre}
                    onChange={e => setDepenseForm({...depenseForm, titre: e.target.value})}
                    required
                  />
                </div>
                <div className="form-group mb-6">
                  <label className="form-label block text-sm font-medium text-gray-700 mb-1">Montant (DA)</label>
                  <input 
                    type="number" 
                    className="form-input w-full border rounded p-2" 
                    value={depenseForm.montant}
                    onChange={e => setDepenseForm({...depenseForm, montant: e.target.value})}
                    required
                  />
                </div>
                <button type="submit" className="btn btn-primary w-full flex justify-center items-center">
                  Enregistrer
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Secretary Expenses View (Simpler)
  if (userRole === 'SECRETAIRE' && data) {
    return (
      <div className="finance-dashboard-container animate-fade-in p-6">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold text-gray-800">Gestion des Dépenses</h1>
          <button className="btn btn-primary" onClick={() => setShowDepenseModal(true)}>
            <Plus size={18} /> Ajouter Dépense
          </button>
        </div>
        
        <div className="glass-panel p-6">
          <div className="table-responsive">
            <table className="table w-full">
              <thead>
                <tr>
                  <th className="text-left">Date</th>
                  <th className="text-left">Catégorie</th>
                  <th className="text-left">Titre</th>
                  <th className="text-left">Montant</th>
                </tr>
              </thead>
              <tbody>
                {data.depenses_list.length === 0 && <tr><td colSpan={4} className="text-center text-gray-500 p-4">Aucune dépense enregistrée.</td></tr>}
                {data.depenses_list.map((d: any) => (
                  <tr key={d.id} className="border-b border-gray-100">
                    <td className="p-3">{d.date}</td>
                    <td className="p-3">
                      <span className="badge badge-secondary text-xs">{d.categorie}</span>
                    </td>
                    <td className="p-3">{d.titre}</td>
                    <td className="p-3 text-red-500 font-bold">{d.montant} DA</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* DEPENSE MODAL (Same as above) */}
        {showDepenseModal && (
          <div className="modal-overlay fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="glass-panel w-96 p-6 relative">
              <button 
                className="absolute top-4 right-4 text-gray-500 hover:text-gray-700"
                onClick={() => setShowDepenseModal(false)}
              >
                <X size={20} />
              </button>
              <h2 className="text-xl font-bold mb-4">Ajouter une dépense</h2>
              <form onSubmit={handleCreateDepense}>
                <div className="form-group mb-4">
                  <label className="form-label block text-sm font-medium text-gray-700 mb-1">Catégorie</label>
                  <select 
                    className="form-input w-full border rounded p-2"
                    value={depenseForm.categorie}
                    onChange={e => setDepenseForm({...depenseForm, categorie: e.target.value})}
                  >
                    <option value="LOYER">Loyer</option>
                    <option value="FACTURES_ABONNEMENTS">Factures et Abonnements</option>
                    <option value="SALAIRES_REMUNERATIONS">Salaires et Rémunérations</option>
                    <option value="PROTHESISTE">Prothésiste / Laboratoire</option>
                    <option value="MATERIEL_CONSOMMABLES">Matériel et Consommables Médicaux</option>
                    <option value="IMPOTS_TAXES_COMPTABILITE">Impôts, Taxes et Comptabilité</option>
                    <option value="AUTRES">Autres</option>
                  </select>
                </div>
                <div className="form-group mb-4">
                  <label className="form-label block text-sm font-medium text-gray-700 mb-1">Titre / Description</label>
                  <input 
                    type="text" 
                    className="form-input w-full border rounded p-2" 
                    value={depenseForm.titre}
                    onChange={e => setDepenseForm({...depenseForm, titre: e.target.value})}
                    required
                  />
                </div>
                <div className="form-group mb-6">
                  <label className="form-label block text-sm font-medium text-gray-700 mb-1">Montant (DA)</label>
                  <input 
                    type="number" 
                    className="form-input w-full border rounded p-2" 
                    value={depenseForm.montant}
                    onChange={e => setDepenseForm({...depenseForm, montant: e.target.value})}
                    required
                  />
                </div>
                <button type="submit" className="btn btn-primary w-full flex justify-center items-center">
                  Enregistrer
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  return null;
}


