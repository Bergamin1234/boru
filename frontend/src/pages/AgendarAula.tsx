import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { publicApi } from '../services/api';
import { GoogleCpfAuthWidget } from '../components/GoogleCpfAuthWidget';
import { formatarCpfInput, validarCPF } from '../utils/sharedFormatters';

export default function AgendarAula() {
  const navigate = useNavigate();
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const modInicial = searchParams.get('modalidade')?.toUpperCase().includes('MMA') ? 'MMA' : 'Muay Thai';

  const [formData, setFormData] = useState({
    nome: '',
    cpf: '',
    telefone: '',
    modalidade: modInicial,
    data: '',
    horario: '',
    googleEmail: '',
    googleSub: ''
  });
  const [erroAgendamento, setErroAgendamento] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  // Grade oficial de Muay Thai + Nova Turma de MMA (Terça e Quinta às 21h - Felipe Borü & Marcos Marcelo)
  const horariosPorDia: Record<string, string[]> = formData.modalidade === 'MMA'
    ? {
        'Segunda-feira': [],
        'Terça-feira': ['21:00 (MMA - Felipe Borü & Marcos Marcelo)'],
        'Quarta-feira': [],
        'Quinta-feira': ['21:00 (MMA - Felipe Borü & Marcos Marcelo)'],
        'Sexta-feira': [],
        'Sábado': [],
        'Domingo': []
      }
    : {
        'Segunda-feira': ['16:00', '18:00 (KIDS)', '19:00', '20:00'],
        'Terça-feira': ['15:00', '19:00', '20:00', '21:00 (MMA +18)', '22:30'],
        'Quarta-feira': ['16:00', '18:00 (KIDS)', '19:00', '20:00'],
        'Quinta-feira': ['15:00', '19:00', '20:00', '21:00 (MMA +18)', '22:30'],
        'Sexta-feira': ['16:00', '18:00 (KIDS)', '19:00', '20:00'],
        'Sábado': ['08:00', '12:30'],
        'Domingo': []
      };

  const [diaSelecionado, setDiaSelecionado] = useState('');
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErroAgendamento('');
    if (!validarCPF(formData.cpf)) {
      setErroAgendamento('Informe um CPF válido (11 dígitos) para agendar sua aula experimental gratuita.');
      return;
    }
    setLoading(true);
    try {
      const isMma = formData.modalidade === 'MMA' || formData.horario.includes('MMA');
      await publicApi.createAppointment({
        ...formData,
        data: diaSelecionado,
        professorNome: isMma ? 'Felipe Borü & Marcos Marcelo (MMA)' : 'Felipe Borü'
      });
      setSuccess(true);
    } catch (error: any) {
      setErroAgendamento(error?.response?.data?.erro || 'Erro ao agendar aula. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-[#0B0B0C] text-zinc-100 flex items-center justify-center p-4 z-[9999] relative">
        <div className="bg-[#141416] border border-green-500/30 p-8 rounded-2xl max-w-md w-full text-center space-y-6">
          <div className="w-20 h-20 bg-green-500/20 text-green-500 rounded-full flex items-center justify-center mx-auto">
            <svg className="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-2xl font-black text-white uppercase">Agendamento Concluído!</h2>
          <p className="text-zinc-400">
            Sua aula experimental foi marcada para <strong>{diaSelecionado}</strong> às <strong>{formData.horario}</strong>.
            <br/><br/>Nossa equipe confirmará com você pelo WhatsApp em breve!
          </p>
          <a 
            href={`https://wa.me/556992384491?text=${encodeURIComponent(`Olá equipe CT BORÜ, agendei minha aula de ${formData.modalidade === 'MMA' || formData.horario.includes('MMA') ? 'MMA (Profs. Felipe Borü e Marcos Marcelo)' : 'Muay Thai (Mestre Felipe Borü)'} para ${diaSelecionado} às ${formData.horario}! Nome: ${formData.nome}`)}`}
            target="_blank"
            className="w-full py-3.5 bg-green-600 hover:bg-green-700 text-white font-bold rounded-xl transition flex items-center justify-center gap-2 shadow-lg shadow-green-600/30"
          >
            <span>📲 Confirmar direto no WhatsApp (+55 69 9238-4491)</span>
          </a>
          <button onClick={() => navigate('/')} className="w-full py-3 bg-zinc-800 hover:bg-zinc-700 font-bold rounded-xl transition text-zinc-300">
            Voltar ao Site Inicial
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0B0C]/80 backdrop-blur-[2px] text-zinc-100 p-4 font-sans z-[9999] relative flex items-center justify-center overflow-hidden">
      <div className="max-w-xl w-full relative z-10">
        
        <div className="mb-6">
          <Link to="/" className="text-zinc-500 hover:text-white transition flex items-center gap-2 text-sm font-semibold">
            ← Voltar ao site principal
          </Link>
        </div>

        <div className="bg-[#141416]/95 backdrop-blur-md border border-zinc-800 rounded-2xl p-6 sm:p-8 shadow-2xl">
          <div className="text-center mb-8">
            <img src="/logo-boru.jpg" alt="BORÜ" className="w-16 h-16 rounded-full mx-auto mb-3 border-2 border-red-600 shadow-lg object-cover" />
            <h1 className="text-3xl font-black text-white uppercase tracking-wider mb-2">Aula Experimental</h1>
            <p className="text-zinc-400 text-sm">Preencha os dados abaixo para agendar seu primeiro treino no CT BORÜ.</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            
            {/* Preenchimento rápido com Google + Trava Anti-Fraude por CPF */}
            <div className="mb-2">
              <GoogleCpfAuthWidget
                mode="AGENDAR"
                buttonLabel="Preencher com Google + CPF (Anti-Fraude)"
                onSuccess={(data) => {
                  setErroAgendamento('');
                  setFormData((prev) => ({
                    ...prev,
                    nome: data?.googleProfile?.name || prev.nome,
                    cpf: data?.cpfVinculado || prev.cpf,
                    googleEmail: data?.googleProfile?.email || '',
                    googleSub: data?.googleProfile?.sub || '',
                  }));
                }}
              />
            </div>

            {erroAgendamento && (
              <div className="p-3 rounded-xl bg-red-950/50 border border-red-500/40 text-red-300 text-xs font-semibold">
                ⚠️ {erroAgendamento}
              </div>
            )}

            {/* Dados de Contato */}
            <div className="space-y-4">
              <div>
                <label className="block text-zinc-400 text-sm font-semibold mb-1">Seu Nome Completo</label>
                <input required type="text" value={formData.nome} onChange={(e) => setFormData({...formData, nome: e.target.value})} className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg px-4 py-3 focus:border-red-500 outline-none" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-400 text-sm font-semibold mb-1">CPF (Obrigatório • 1 Aula Grátis/CPF)</label>
                  <input
                    required
                    type="text"
                    inputMode="numeric"
                    maxLength={14}
                    value={formData.cpf}
                    onChange={(e) => setFormData({...formData, cpf: formatarCpfInput(e.target.value)})}
                    placeholder="000.000.000-00"
                    className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg px-4 py-3 font-mono focus:border-red-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-zinc-400 text-sm font-semibold mb-1">WhatsApp</label>
                  <input required type="text" value={formData.telefone} onChange={(e) => setFormData({...formData, telefone: e.target.value})} placeholder="(00) 00000-0000" className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg px-4 py-3 focus:border-red-500 outline-none" />
                </div>
              </div>
              <div>
                <label className="block text-zinc-400 text-sm font-semibold mb-2">Modalidade Desejada</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => { setFormData({...formData, modalidade: 'Muay Thai', horario: ''}); setDiaSelecionado(''); }}
                    className={`p-3 rounded-xl text-left border transition ${formData.modalidade === 'Muay Thai' ? 'bg-red-600/20 border-red-500 text-white' : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-zinc-700'}`}
                  >
                    <div className="text-xs font-black uppercase text-red-400">🥊 Muay Thai Tradicional</div>
                    <div className="text-[11px] text-zinc-300 mt-0.5">Mestre Felipe Borü • Seg a Sáb</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setFormData({...formData, modalidade: 'MMA', horario: '21:00 (MMA - Felipe Borü & Marcos Marcelo)'}); setDiaSelecionado('Terça-feira'); }}
                    className={`p-3 rounded-xl text-left border transition ${formData.modalidade === 'MMA' ? 'bg-amber-500/20 border-amber-500 text-white' : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-zinc-700'}`}
                  >
                    <div className="text-xs font-black uppercase text-amber-400">🔥 MMA — Nova Turma (+18)</div>
                    <div className="text-[11px] text-zinc-300 mt-0.5">Felipe Borü & Marcos Marcelo • Ter e Qui 21h</div>
                  </button>
                </div>
              </div>
            </div>

            {/* Escolha do Dia */}
            <div>
              <label className="block text-zinc-400 text-sm font-semibold mb-3">Escolha o Dia da Semana</label>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {Object.keys(horariosPorDia).filter(dia => (horariosPorDia[dia]?.length || 0) > 0).map(dia => (
                  <button 
                    key={dia} 
                    type="button"
                    onClick={() => { setDiaSelecionado(dia); setFormData({...formData, horario: ''}) }}
                    className={`p-2 rounded-lg text-xs font-bold transition border ${diaSelecionado === dia ? 'bg-red-600 border-red-500 text-white' : 'bg-zinc-900 border-zinc-700 text-zinc-400 hover:border-zinc-500'}`}
                  >
                    {dia.split('-')[0]}
                  </button>
                ))}
              </div>
            </div>

            {/* Escolha do Horário */}
            {diaSelecionado && (
              <div className="animate-in fade-in slide-in-from-top-4 duration-300">
                <label className="block text-zinc-400 text-sm font-semibold mb-3">Horários disponíveis ({diaSelecionado})</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {(horariosPorDia[diaSelecionado] || []).map(hora => (
                    <button 
                      key={hora} 
                      type="button"
                      onClick={() => setFormData({...formData, horario: hora})}
                      className={`p-3 rounded-lg text-sm font-bold transition border ${formData.horario === hora ? 'bg-amber-500 text-red-950 border-amber-400' : 'bg-zinc-900 border-zinc-700 text-zinc-300 hover:border-zinc-500'}`}
                    >
                      {hora}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <button 
              type="submit" 
              disabled={loading || !formData.horario}
              className={`w-full py-4 rounded-xl font-black uppercase tracking-widest text-sm transition mt-4 ${formData.horario ? 'bg-red-600 hover:bg-red-700 text-white shadow-lg shadow-red-600/20' : 'bg-zinc-800 text-zinc-600 cursor-not-allowed'}`}
            >
              {loading ? 'Agendando...' : 'Confirmar Agendamento'}
            </button>

          </form>
        </div>
      </div>
    </div>
  );
}
