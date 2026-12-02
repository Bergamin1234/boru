import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import NoticeCard from '../components/NoticeCard';
import { adminApi, publicApi } from '../services/api';
import { AdminGamificationTab } from '../components/AdminGamificationTab';
import { FileUploadInput } from '../components/FileUploadInput';
import { DevDashboardTab } from '../components/DevDashboardTab';
import { FinancialDashboardTab } from '../components/FinancialDashboardTab';
import { SplitRollCallTab } from '../components/SplitRollCallTab';
import { CashRegisterTab } from '../components/CashRegisterTab';
import { TeacherCommissionsTab } from '../components/TeacherCommissionsTab';
import { OccupancyDashboardTab } from '../components/OccupancyDashboardTab';
import { Student360Modal } from '../components/Student360Modal';
import { AdminStoreRedemptionsTab } from '../components/AdminStoreRedemptionsTab';
import { InteractiveCombatCalendar } from '../components/InteractiveCombatCalendar';
import { BoruAiAutonomousTab } from '../components/BoruAiAutonomousTab';
import { FirstCheckinIdentificationBanner } from '../components/FirstCheckinIdentificationBanner';
import { AdminPartnersTab } from '../components/AdminPartnersTab';
import { ManagementReportModal } from '../components/ManagementReportModal';
import { GoogleCpfAuthWidget } from '../components/GoogleCpfAuthWidget';
import {
  exportGovernanceWorkbookXlsx,
  exportStudentsAnalyticsXlsx,
  exportLeadsAnalyticsXlsx,
} from '../utils/exportGovernanceUtils';
import {
  formatarCpfInput,
  formatarWhatsUrl,
  GRADUACOES_POR_MODALIDADE as graduacoesPorModalidade,
  isDiariaOuConvenio,
  OPCOES_TEMPO_DOCENCIA as opcoesTempoDocencia,
  shiftMonthYear,
  TEMPOS_DE_AULA as temposDeAula,
} from '../utils/sharedFormatters';

const ATENDENTE_ALLOWED_TABS = new Set([
  'agendamentos',
  'alunos',
  'chamada_diaria',
  'calendario_geral',
  'presencas',
  'ocupacao',
  'avisos',
  'resgates_loja',
]);

export default function AdminDashboard({
  modoInicial = 'ADMIN',
}: {
  modoInicial?: 'PROFESSOR' | 'ATENDENTE' | 'ADMIN';
}) {
  const [modoLogin, setModoLogin] = useState<'PROFESSOR' | 'ATENDENTE' | 'ADMIN'>(modoInicial);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [usuarioLogado, setUsuarioLogado] = useState<any>(null);
  const [loginInput, setLoginInput] = useState('');
  const [password, setPassword] = useState('');
  const [mostrarSenhaLogin, setMostrarSenhaLogin] = useState(false);
  const [mostrarSenhaNovoProf, setMostrarSenhaNovoProf] = useState(false);
  const [mostrarSenhaEditarProf, setMostrarSenhaEditarProf] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);

  const isAtendente = usuarioLogado?.cargo === 'ATENDENTE';

  useEffect(() => {
    setModoLogin(modoInicial);
    if (modoInicial === 'PROFESSOR') {
      setAbaAtiva('chamada_diaria');
    } else if (modoInicial === 'ATENDENTE') {
      setAbaAtiva('alunos');
    }
  }, [modoInicial]);
  
  const [metricas, setMetricas] = useState<any>({
    totalAlunos: 0,
    assinaturasAtivas: 0,
    inadimplentes: 0,
    taxaPresencaMedia: 100,
    alunosEmRisco: 0,
    presencasHoje: 0
  });
  const [alunos, setAlunos] = useState<any[]>([]);
  const [agendamentos, setAgendamentos] = useState<any>({ pendentes: [], posAula: [], finalizados: [] });
  const [presencas, setPresencas] = useState<any[]>([]);
  const [professores, setProfessores] = useState<any[]>([]);
  const [avisos, setAvisos] = useState<any[]>([]);
  const [produtos, setProdutos] = useState<any[]>([]);
  const [categoriaFiltroLoja, setCategoriaFiltroLoja] = useState('TODOS');
  const [loading, setLoading] = useState(true);

  // Abas: 'alunos' | 'calendario_geral' | 'presencas' | 'avisos' | 'loja' | 'agendamentos' | 'professores'
  const [abaAtiva, setAbaAtiva] = useState('alunos');
  const [subAbaExperimental, setSubAbaExperimental] = useState<'pendentes' | 'posAula'>('pendentes');
  const [aluno360Id, setAluno360Id] = useState<string | null>(null);

  // Filtros e busca de Alunos
  const [buscaAluno, setBuscaAluno] = useState('');
  const [filtroAssiduidade, setFiltroAssiduidade] = useState<'TODOS' | 'ATIVO' | 'INATIVO' | 'ALTA' | 'REGULAR' | 'RISCO' | 'DIARIA'>('TODOS');

  // Filtros e lote em Chamada & Presenças
  const [filtroChamada, setFiltroChamada] = useState<'TODOS' | 'PRESENTE' | 'FALTA' | 'DOENCA' | 'AGENDADO'>('TODOS');
  const [filtroPerfilCheckin, setFiltroPerfilCheckin] = useState<'TODOS' | 'PRIMEIRO_CHECKIN' | 'RECORRENTE'>('TODOS');
  const [buscaPresenca, setBuscaPresenca] = useState('');
  const [selecionadosLote, setSelecionadosLote] = useState<string[]>([]);
  const [loteLoading, setLoteLoading] = useState(false);

  // Calendário Geral da Academia & Frequência Coletiva
  const [frequenciaGeral, setFrequenciaGeral] = useState<any>(null);
  const [loadingFrequenciaGeral, setLoadingFrequenciaGeral] = useState(false);
  const [mesFrequenciaGeral, setMesFrequenciaGeral] = useState(new Date().getMonth() + 1);
  const [anoFrequenciaGeral, setAnoFrequenciaGeral] = useState(new Date().getFullYear());
  const [diaSelecionadoGeral, setDiaSelecionadoGeral] = useState<string>(new Date().toISOString().split('T')[0]);
  const [buscaAlunoDiaGeral, setBuscaAlunoDiaGeral] = useState('');

  // Modal Lançar Aluno no Dia do Calendário Geral (Individual & Em Lote via Tabela)
  const [modalLancarDia, setModalLancarDia] = useState(false);
  const [modoLancarDia, setModoLancarDia] = useState<'LOTE' | 'INDIVIDUAL'>('LOTE');
  const [subAbaCalendario, setSubAbaCalendario] = useState<'grade_aulas' | 'coletivo_lote'>('grade_aulas');
  const [alunoLancarDia, setAlunoLancarDia] = useState('');
  const [buscaAlunoLancarIndividual, setBuscaAlunoLancarIndividual] = useState('');
  const [statusLancarDia, setStatusLancarDia] = useState('PRESENTE');
  const [justificativaLancarDia, setJustificativaLancarDia] = useState('');
  const [buscaLancarDia, setBuscaLancarDia] = useState('');
  const [filtroPlanoLancarDia, setFiltroPlanoLancarDia] = useState('TODOS');
  const [apenasNaoLancadosDia, setApenasNaoLancadosDia] = useState(false);
  const [alunosSelecionadosDia, setAlunosSelecionadosDia] = useState<string[]>([]);
  const [salvandoLoteDia, setSalvandoLoteDia] = useState(false);

  // Busca em Aulas Experimentais / Agendamentos
  const [buscaAgendamento, setBuscaAgendamento] = useState('');

  // Ref para rolagem suave da barra de abas com identidade visual Borü
  const tabsScrollRef = React.useRef<HTMLDivElement | null>(null);
  const scrollTabs = (direction: 'left' | 'right') => {
    if (tabsScrollRef.current) {
      tabsScrollRef.current.scrollBy({
        left: direction === 'left' ? -280 : 280,
        behavior: 'smooth',
      });
    }
  };

  // Modal Novo Aluno
  const [showModal, setShowModal] = useState(false);
  const [novoAluno, setNovoAluno] = useState({ nome: '', cpf: '', email: '', telefone: '', modalidade: 'Muay Thai', plano: '2x na semana', is_bolsista: false });

  // Modal Baixa Manual com DatePicker (Módulo 5)
  const [alunoBaixaModal, setAlunoBaixaModal] = useState<any>(null);
  const [dataPagamentoBaixa, setDataPagamentoBaixa] = useState<string>(new Date().toISOString().split('T')[0]);
  const [metodoPagamentoBaixa, setMetodoPagamentoBaixa] = useState<string>('PIX / Presencial');
  const [salvandoBaixaRapida, setSalvandoBaixaRapida] = useState(false);

  // Modal Novo Professor (Apenas Admin)
  const [showModalProf, setShowModalProf] = useState(false);
  const [novoProfessor, setNovoProfessor] = useState({
    nome: '',
    email: '',
    cpf: '',
    senha: '',
    cargo: 'PROFESSOR',
    telefone: '',
    modalidade: 'Muay Thai',
    graduacao: 'Prajied Azul Escuro e Preto',
    prajied_faixa: 'Prajied Azul Escuro e Preto',
    fotoPerfilUrl: '',
    tempoPratica: '',
    tempoDocencia: '3 a 5 anos dando aulas',
    tempoAula: '60 min',
    horariosAula: '',
    cargaHorariaSemanal: ''
  });

  // Modal Editar Professor
  const [showModalEditarProf, setShowModalEditarProf] = useState(false);
  const [professorParaEditar, setProfessorParaEditar] = useState<any>(null);

  // Modal Novo Aviso no Mural
  const [showModalAviso, setShowModalAviso] = useState(false);
  const [novoAviso, setNovoAviso] = useState({
    titulo: '',
    conteudo: '',
    tipo: 'GERAL',
    fixado: false
  });

  // Modal Configurações da Galeria de Fotos (Página Inicial)
  const [showModalGaleria, setShowModalGaleria] = useState(false);
  const [fotosGaleria, setFotosGaleria] = useState<any[]>([]);
  const [carregandoGaleria, setCarregandoGaleria] = useState(false);
  const [showManagementReportModal, setShowManagementReportModal] = useState(false);
  const [exportingQuickXlsx, setExportingQuickXlsx] = useState(false);

  const exportarExcelCompleto1Clique = async () => {
    setExportingQuickXlsx(true);
    try {
      let transacoesFin: any[] = [];
      let registrosFin: any[] = [];
      try {
        const finRes = await adminApi.getFinancialDashboard({
          mes: new Date().getMonth() + 1,
          ano: new Date().getFullYear(),
        });
        transacoesFin = finRes.data?.transacoes || [];
        registrosFin = finRes.data?.registros || [];
      } catch (_e) {}

      exportGovernanceWorkbookXlsx({
        alunos,
        metricas,
        transacoesFinanceiras: transacoesFin,
        registrosFinanceiros: registrosFin,
        presencas,
        agendamentosExperimentais: agendamentos,
        professores,
        emitidoPor: usuarioLogado?.nome || 'Administração CT Borü',
        filtros: {
          periodo: 'TUDO',
          statusAluno: 'TODOS',
          modalidade: 'TODAS',
        },
      });
    } finally {
      setExportingQuickXlsx(false);
    }
  };
  const [salvandoFotoGaleria, setSalvandoFotoGaleria] = useState(false);
  const [novaFotoGaleria, setNovaFotoGaleria] = useState({
    url: '',
    titulo: '',
    subtitulo: '',
    fileira: 'superior' as 'superior' | 'inferior'
  });

  // Modal Novo / Editar Produto na Loja
  const [showModalProduto, setShowModalProduto] = useState(false);
  const [produtoEditandoId, setProdutoEditandoId] = useState<string | null>(null);
  const [novoProduto, setNovoProduto] = useState({
    nome: '',
    categoria: 'PROTETOR_BUCAL',
    preco: '',
    estoque: '10',
    descricao: '',
    imagemUrl: ''
  });

  // Modal Calendário / Presença Detalhada do Aluno Individual
  const [alunoSelecionado, setAlunoSelecionado] = useState<any>(null);
  const [calendarioDados, setCalendarioDados] = useState<any>(null);
  const [loadingCalendario, setLoadingCalendario] = useState(false);
  const [mesCalendario, setMesCalendario] = useState(new Date().getMonth() + 1);
  const [anoCalendario, setAnoCalendario] = useState(new Date().getFullYear());

  // Modal de Ação do Dia no Calendário Individual
  const [diaSelecionadoAcao, setDiaSelecionadoAcao] = useState<string | null>(null);
  const [statusAcaoDia, setStatusAcaoDia] = useState('PRESENTE');
  const [justificativaInput, setJustificativaInput] = useState('');
  const [tipoJustificativaInput, setTipoJustificativaInput] = useState('DOENCA');
  const [modalAcaoDia, setModalAcaoDia] = useState(false);

  // Modal Efetivar Matrícula do Aluno (Fez a Matrícula)
  const [leadParaConverter, setLeadParaConverter] = useState<any>(null);
  const [salvandoMatricula, setSalvandoMatricula] = useState(false);
  const [formMatricula, setFormMatricula] = useState({
    nome: '',
    telefone: '',
    cpf: '',
    email: '',
    modalidade: 'Muay Thai',
    graduacao: 'Branco',
    prajied: 'Branco',
    plano: '2x na semana',
    valorMensalidade: '130',
    dataAdesao: new Date().toISOString().split('T')[0],
    dataVencimento: '',
    isBolsista: false,
    senha: '',
    observacao: ''
  });

  const parseObsExperimental = (obs?: string) => {
    if (!obs) return { cpf: '', modalidade: 'Muay Thai', professor: '' };
    const matchCpf = obs.match(/CPF:\s*([0-9\.\-]+)/i);
    const cpf = matchCpf ? matchCpf[1].trim() : '';

    let modalidade = 'Muay Thai';
    const obsLower = obs.toLowerCase();
    if (obsLower.includes('jiu-jitsu') || obsLower.includes('jiu jitsu')) modalidade = 'Jiu-Jitsu';
    else if (obsLower.includes('boxe')) modalidade = 'Boxe';
    else if (obsLower.includes('judô') || obsLower.includes('judo')) modalidade = 'Judô';
    else if (obsLower.includes('mma')) modalidade = 'MMA';
    else if (obsLower.includes('cross')) modalidade = 'Cross Fight';
    else if (obsLower.includes('taekwondo')) modalidade = 'Taekwondo';
    else if (obsLower.includes('muay thai')) modalidade = 'Muay Thai';

    const matchProf = obs.match(/Professor:\s*([^|]+)/i);
    const professor = matchProf ? matchProf[1].trim() : '';

    return { cpf, modalidade, professor };
  };

  const handlePlanoMatriculaChange = (novoPlano: string) => {
    let valorSugerido = '130';
    if (novoPlano.includes('MMA')) valorSugerido = '250';
    else if (novoPlano === '3x na semana') valorSugerido = '160';
    else if (novoPlano === '5x na semana') valorSugerido = '200';
    else if (novoPlano === 'Todos os Horários') valorSugerido = '280';
    else if (novoPlano === 'Diária') valorSugerido = '40';
    else if (novoPlano === 'Wellhub' || novoPlano === 'TotalPass') valorSugerido = '0';

    setFormMatricula(prev => ({
      ...prev,
      plano: novoPlano,
      modalidade: novoPlano.includes('MMA') ? 'MMA' : prev.modalidade,
      valorMensalidade: valorSugerido
    }));
  };

  const abrirModalMatricula = (ag: any) => {
    const parsed = parseObsExperimental(ag.observacao);
    const cpfLimpo = parsed.cpf ? parsed.cpf.replace(/\D/g, '') : '';
    const hojeStr = new Date().toISOString().split('T')[0];

    const dataVenc = new Date();
    dataVenc.setDate(dataVenc.getDate() + 30);
    const vencStr = dataVenc.toISOString().split('T')[0];

    setFormMatricula({
      nome: ag.nome || '',
      telefone: ag.telefone || '',
      cpf: parsed.cpf || '',
      email: '',
      modalidade: parsed.modalidade || 'Muay Thai',
      graduacao: 'Branco',
      prajied: 'Branco',
      plano: '2x na semana',
      valorMensalidade: '130',
      dataAdesao: hojeStr,
      dataVencimento: vencStr,
      isBolsista: false,
      senha: cpfLimpo.length >= 6 ? cpfLimpo.slice(0, 6) : '123456',
      observacao: ag.observacao || ''
    });
    setLeadParaConverter(ag);
  };

  useEffect(() => {
    if (isLoggedIn) {
      carregarDashboard();
      carregarFrequenciaGeral(mesFrequenciaGeral, anoFrequenciaGeral);
    }
  }, [isLoggedIn]);

  // Travar o scroll da página de fundo (116 alunos) sempre que qualquer modal estiver aberto
  useEffect(() => {
    const algumModalAberto = Boolean(
      alunoSelecionado ||
      modalLancarDia ||
      showModalProduto ||
      showModal ||
      alunoBaixaModal ||
      showModalProf ||
      showModalEditarProf ||
      showModalAviso ||
      showModalGaleria ||
      modalAcaoDia ||
      leadParaConverter
    );

    if (algumModalAberto) {
      const scrollBarWidth = window.innerWidth - document.documentElement.clientWidth;
      document.body.style.overflow = 'hidden';
      if (scrollBarWidth > 0) {
        document.body.style.paddingRight = `${scrollBarWidth}px`;
      }
    } else {
      document.body.style.overflow = '';
      document.body.style.paddingRight = '';
    }

    return () => {
      document.body.style.overflow = '';
      document.body.style.paddingRight = '';
    };
  }, [
    alunoSelecionado,
    modalLancarDia,
    showModalProduto,
    showModal,
    alunoBaixaModal,
    showModalProf,
    showModalEditarProf,
    showModalAviso,
    showModalGaleria,
    modalAcaoDia,
    leadParaConverter
  ]);

  const carregarDashboard = async () => {
    setLoading(true);
    try {
      const [dashRes, agendRes, presencasRes, avisosRes, produtosRes] = await Promise.all([
        adminApi.getDashboard(),
        adminApi.getAppointments(),
        adminApi.getAttendance(),
        publicApi.getNotices(),
        publicApi.getProducts()
      ]);
      setMetricas(dashRes.data.metricas);
      setAlunos(dashRes.data.alunos);
      setAgendamentos(agendRes.data);
      setPresencas(presencasRes.data);
      setAvisos(avisosRes.data);
      setProdutos(produtosRes.data);

      if (usuarioLogado?.cargo === 'ADMIN') {
        const profsRes = await adminApi.getTeachers();
        setProfessores(profsRes.data);
      }
    } catch (error) {
      console.error('Erro ao carregar dashboard', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAtendente && !ATENDENTE_ALLOWED_TABS.has(abaAtiva)) {
      setAbaAtiva('alunos');
    }
  }, [isAtendente, abaAtiva]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    try {
      const response = await adminApi.login({
        emailOuUsuario: loginInput,
        senha: password
      });
      const user = response.data.usuario;
      setUsuarioLogado(user);
      if (user?.cargo === 'ATENDENTE' || modoLogin === 'ATENDENTE') {
        setAbaAtiva('alunos');
      } else if (user?.cargo !== 'ADMIN' || modoLogin === 'PROFESSOR') {
        setAbaAtiva('chamada_diaria');
      } else {
        setAbaAtiva('alunos');
      }
      setIsLoggedIn(true);
    } catch (error: any) {
      alert(error.response?.data?.erro || 'Erro ao realizar login.');
    } finally {
      setLoginLoading(false);
    }
  };

  // ==========================================
  // PROFESSORES / EQUIPE (Exclusivo Admin)
  // ==========================================
  const criarProfessor = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((novoProfessor.cargo === 'PROFESSOR' || novoProfessor.cargo === 'ATENDENTE') && !novoProfessor.cpf) {
      alert(`O CPF do ${novoProfessor.cargo === 'ATENDENTE' ? 'atendente' : 'professor'} é obrigatório para que ele possa acessar o sistema.`);
      return;
    }
    try {
      await adminApi.createTeacher({
        ...novoProfessor,
        prajied_faixa: novoProfessor.prajied_faixa || novoProfessor.graduacao,
        horarios_aula: novoProfessor.horariosAula ? novoProfessor.horariosAula.split(/[,|]/).map((s) => s.trim()).filter(Boolean) : []
      });
      alert(`Professor ${novoProfessor.nome} cadastrado com sucesso!\n\nEle poderá acessar o painel informando o CPF e a senha cadastrada.`);
      setShowModalProf(false);
      setNovoProfessor({
        nome: '',
        email: '',
        cpf: '',
        senha: '',
        cargo: 'PROFESSOR',
        telefone: '',
        modalidade: 'Muay Thai',
        graduacao: 'Prajied Azul Escuro e Preto',
        prajied_faixa: 'Prajied Azul Escuro e Preto',
        fotoPerfilUrl: '',
        tempoPratica: '',
        tempoDocencia: '3 a 5 anos dando aulas',
        tempoAula: '60 min',
        horariosAula: '',
        cargaHorariaSemanal: ''
      });
      carregarDashboard();
    } catch (error: any) {
      alert(error.response?.data?.erro || 'Erro ao criar professor.');
    }
  };

  const handleRedefinirSenhaProfessor = async (prof: any) => {
    const nova = prompt(`Definir NOVA SENHA para o professor ${prof.nome} (Login CPF: ${prof.cpf || 'Não informado'}):\n\n(Apenas o Administrador pode redefinir esta senha caso o professor tenha esquecido)`);
    if (!nova) return;
    if (nova.trim().length < 4) {
      alert('A senha deve conter no mínimo 4 caracteres.');
      return;
    }
    try {
      await adminApi.resetTeacherPassword(prof.id, nova.trim());
      alert(`Senha do professor ${prof.nome} alterada com sucesso para: "${nova.trim()}"!\nInforme ao professor para ele acessar com seu CPF.`);
      carregarDashboard();
    } catch (error: any) {
      alert(error.response?.data?.erro || 'Erro ao redefinir senha do professor.');
    }
  };

  const abrirModalEdicaoProf = (prof: any) => {
    if (!prof) return;
    const mod = prof.modalidade || (prof.is_dev ? '[DEV-SYSTEM]' : 'Muay Thai');
    const grad = prof.prajied_faixa || prof.graduacao || prof.prajied || (graduacoesPorModalidade[mod]?.[0] || (prof.is_dev ? 'Desenvolvedor do Sistema [DEV-SYSTEM]' : ''));
    setProfessorParaEditar({
      id: prof.id,
      nome: prof.nome || '',
      email: prof.email || '',
      cpf: prof.cpf || '',
      telefone: prof.telefone || '',
      cargo: prof.cargo || 'PROFESSOR',
      modalidade: mod,
      graduacao: grad,
      prajied_faixa: grad,
      fotoPerfilUrl: prof.fotoPerfilUrl || '',
      tempoPratica: prof.tempoPratica || '',
      tempoDocencia: prof.tempoDocencia || (prof.is_dev ? 'Engenharia & Arquitetura de Software' : ''),
      tempoAula: prof.tempoAula || (prof.is_dev ? 'Disponibilidade Dev' : '60 min'),
      horariosAula: prof.horariosAula || (Array.isArray(prof.horarios_aula) ? prof.horarios_aula.join(', ') : (prof.horarios_aula || (prof.is_dev ? 'Suporte & Atualizações Contínuas' : ''))),
      cargaHorariaSemanal: prof.cargaHorariaSemanal || '',
      senha: ''
    });
    setShowModalEditarProf(true);
  };

  const salvarEdicaoProfessor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!professorParaEditar) return;
    try {
      const horariosTexto = professorParaEditar.horariosAula ? String(professorParaEditar.horariosAula).trim() : '';
      const payload: any = {
        nome: professorParaEditar.nome ? String(professorParaEditar.nome).trim() : '',
        email: professorParaEditar.email ? String(professorParaEditar.email).trim().toLowerCase() : undefined,
        cpf: professorParaEditar.cpf ? String(professorParaEditar.cpf).trim() : '',
        telefone: professorParaEditar.telefone ? String(professorParaEditar.telefone).trim() : '',
        cargo: professorParaEditar.cargo,
        modalidade: professorParaEditar.modalidade,
        graduacao: professorParaEditar.graduacao,
        prajied_faixa: professorParaEditar.prajied_faixa || professorParaEditar.graduacao,
        fotoPerfilUrl: professorParaEditar.fotoPerfilUrl || null,
        tempoPratica: professorParaEditar.tempoPratica || '',
        tempoDocencia: professorParaEditar.tempoDocencia || '',
        tempoAula: professorParaEditar.tempoAula || '60 min',
        horariosAula: horariosTexto,
        horarios_aula: horariosTexto,
        cargaHorariaSemanal: professorParaEditar.cargaHorariaSemanal || ''
      };
      if (professorParaEditar.senha && professorParaEditar.senha.trim().length > 0) {
        payload.senha = professorParaEditar.senha.trim();
      }
      const response = await adminApi.updateTeacher(professorParaEditar.id, payload);
      alert('Dados atualizados com sucesso!');

      // Sincroniza usuário logado caso ele tenha editado seu próprio perfil
      if (response.data?.professor && (
        professorParaEditar.id === usuarioLogado?.id ||
        professorParaEditar.email === usuarioLogado?.email ||
        (usuarioLogado?.cpf && professorParaEditar.cpf && usuarioLogado.cpf.replace(/\D/g, '') === professorParaEditar.cpf.replace(/\D/g, ''))
      )) {
        setUsuarioLogado((prev: any) => ({
          ...prev,
          ...response.data.professor
        }));
      }

      setShowModalEditarProf(false);
      setProfessorParaEditar(null);
      carregarDashboard();
    } catch (error: any) {
      alert(error.response?.data?.erro || 'Erro ao atualizar dados do professor.');
    }
  };

  const removerProfessor = async (id: string, nome: string) => {
    if (confirm(`Tem certeza que deseja remover o professor(a) ${nome}?`)) {
      try {
        await adminApi.deleteTeacher(id);
        alert('Professor removido.');
        carregarDashboard();
      } catch (error) {
        alert('Erro ao remover professor.');
      }
    }
  };

  // ==========================================
  // MURAL DE AVISOS
  // ==========================================
  const criarAviso = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminApi.createNotice({
        ...novoAviso,
        autorNome: usuarioLogado?.nome || 'Felipe Borü',
        autorCargo: usuarioLogado?.cargo === 'ADMIN' ? 'Administrador' : 'Professor'
      });
      alert('Aviso publicado no mural com sucesso!');
      setShowModalAviso(false);
      setNovoAviso({ titulo: '', conteudo: '', tipo: 'GERAL', fixado: false });
      carregarDashboard();
    } catch (error) {
      alert('Erro ao criar aviso.');
    }
  };

  const removerAviso = async (id: string) => {
    if (confirm('Deseja excluir este comunicado do mural?')) {
      try {
        await adminApi.deleteNotice(id);
        carregarDashboard();
      } catch (error) {
        alert('Erro ao excluir aviso.');
      }
    }
  };

  // ==========================================
  // CONFIGURAÇÕES DA GALERIA DE FOTOS (PÁGINA INICIAL)
  // ==========================================
  const carregarFotosGaleria = async () => {
    try {
      setCarregandoGaleria(true);
      const res = await adminApi.getGallery();
      setFotosGaleria(res.data?.galeria || []);
    } catch (error) {
      console.error('Erro ao carregar fotos da galeria:', error);
    } finally {
      setCarregandoGaleria(false);
    }
  };

  const adicionarFotoGaleria = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!novaFotoGaleria.url) {
      alert('Por favor, informe a URL da imagem ou faça o upload.');
      return;
    }
    try {
      setSalvandoFotoGaleria(true);
      await adminApi.addGalleryPhoto(novaFotoGaleria);
      alert('Foto adicionada à galeria com sucesso!');
      setNovaFotoGaleria({ url: '', titulo: '', subtitulo: '', fileira: 'superior' });
      await carregarFotosGaleria();
    } catch (error) {
      alert('Erro ao adicionar foto à galeria.');
    } finally {
      setSalvandoFotoGaleria(false);
    }
  };

  const removerFotoGaleria = async (id: string) => {
    if (confirm('Tem certeza que deseja remover esta foto da galeria da página inicial?')) {
      try {
        await adminApi.deleteGalleryPhoto(id);
        await carregarFotosGaleria();
      } catch (error) {
        alert('Erro ao excluir foto da galeria.');
      }
    }
  };

  const restaurarFotosPadrao = async () => {
    if (confirm('Deseja restaurar as 6 fotos originais padrão da galeria? Isso substituirá as fotos atuais.')) {
      try {
        setCarregandoGaleria(true);
        await adminApi.restoreGalleryDefault();
        await carregarFotosGaleria();
        alert('Galeria restaurada para as fotos padrão com sucesso!');
      } catch (error) {
        alert('Erro ao restaurar galeria.');
      } finally {
        setCarregandoGaleria(false);
      }
    }
  };

  // ==========================================
  // LOJA & MERCADO (BETA)
  // ==========================================
  const criarProduto = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (produtoEditandoId) {
        await adminApi.updateProduct(produtoEditandoId, novoProduto);
        alert('Produto atualizado com sucesso!');
      } else {
        await adminApi.createProduct(novoProduto);
        alert('Produto adicionado ao catálogo da loja!');
      }
      setShowModalProduto(false);
      setProdutoEditandoId(null);
      setNovoProduto({ nome: '', categoria: 'PROTETOR_BUCAL', preco: '', estoque: '10', descricao: '', imagemUrl: '' });
      carregarDashboard();
    } catch (error) {
      alert('Erro ao salvar produto.');
    }
  };

  const abrirEditarProduto = (prod: any) => {
    setProdutoEditandoId(prod.id);
    setNovoProduto({
      nome: prod.nome || '',
      categoria: prod.categoria || 'PROTETOR_BUCAL',
      preco: String(prod.preco ?? ''),
      estoque: String(prod.estoque ?? '0'),
      descricao: prod.descricao || '',
      imagemUrl: prod.imagemUrl || ''
    });
    setShowModalProduto(true);
  };

  const removerProduto = async (id: string) => {
    if (confirm('Deseja excluir este produto do estoque?')) {
      try {
        await adminApi.deleteProduct(id);
        carregarDashboard();
      } catch (error) {
        alert('Erro ao remover produto.');
      }
    }
  };

  // ==========================================
  // ALUNOS & MENSALIDADES
  // ==========================================
  const criarAluno = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await adminApi.createStudent(novoAluno);
      alert(`Aluno criado com sucesso!\n\nSenha temporária gerada: ${response.data.senhaTemporaria}\n(Envie isso para o aluno acessar o portal)`);
      carregarDashboard();
      setShowModal(false);
      setNovoAluno({ nome: '', cpf: '', email: '', telefone: '', modalidade: 'Muay Thai', plano: '2x na semana', is_bolsista: false });
    } catch (error: any) {
      alert(error.response?.data?.erro || 'Erro ao criar aluno.');
    }
  };

  // MÓDULO 5: Abre o Modal com DatePicker (Calendário) para Baixa Manual
  const handleRegistrarPagamento = async (aluno: any) => {
    setAlunoBaixaModal(aluno);
    setDataPagamentoBaixa(new Date().toISOString().split('T')[0]);
    setMetodoPagamentoBaixa('PIX / Presencial');
  };

  const confirmarBaixaComCalendario = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!alunoBaixaModal) return;
    setSalvandoBaixaRapida(true);
    try {
      const response = await adminApi.registerPayment(alunoBaixaModal.id, {
        dataPagamento: dataPagamentoBaixa,
        metodoPagamento: metodoPagamentoBaixa
      });
      alert(response.data.mensagem);
      setAlunoBaixaModal(null);
      carregarDashboard();
      if (alunoSelecionado && alunoSelecionado.id === alunoBaixaModal.id) {
        abrirCalendarioAluno(alunoSelecionado);
      }
    } catch (error: any) {
      alert(error.response?.data?.erro || 'Erro ao registrar pagamento.');
    } finally {
      setSalvandoBaixaRapida(false);
    }
  };

  // MÓDULO 1: Alternar flag is_bolsista
  const handleToggleBolsista = async (aluno: any) => {
    const novoStatus = !aluno.is_bolsista;
    if (!confirm(`Deseja definir ${aluno.nome} como ${novoStatus ? 'ALUNO BOLSISTA (Isento de mensalidades)' : 'ALUNO MENSALISTA REGULAR'}?`)) return;
    try {
      await adminApi.toggleStudentBolsista(aluno.id, novoStatus);
      carregarDashboard();
    } catch (error: any) {
      alert(error.response?.data?.erro || 'Erro ao atualizar status de bolsista.');
    }
  };

  // MÓDULO 4: Automação de WhatsApp para Aula Experimental
  const handleAvisarExperimentalWhatsApp = (ag: any) => {
    const nomeAlunos = ag.nome || 'Aluno(a)';
    const nomeProfessor = ag.professorNome || usuarioLogado?.nome || 'Felipe Borü';
    const dataHoraFormatada = `${ag.data || 'Data a confirmar'} às ${ag.horario || 'Horário a confirmar'}`;

    const textoMensagem = `${nomeAlunos}, agendada sua aula experimental de Muay Thai com o Professor ${nomeProfessor}, ${dataHoraFormatada} no BORÜ CENTRO DE COMBATE.\n📍 Rua Doutor Agenor de Carvalho, n° 1168 - Bairro Agenor de Carvalho\nAguardamos vocês! Recomendamos chegar com 10 minutos de antecedência. Bem vindos(as)! 🐺`;

    let numeroLimpo = (ag.telefone || '').replace(/\D/g, '');
    if (numeroLimpo && !numeroLimpo.startsWith('55') && (numeroLimpo.length === 10 || numeroLimpo.length === 11)) {
      numeroLimpo = '55' + numeroLimpo;
    }

    const url = numeroLimpo
      ? `https://wa.me/${numeroLimpo}?text=${encodeURIComponent(textoMensagem)}`
      : `https://wa.me/?text=${encodeURIComponent(textoMensagem)}`;

    window.open(url, '_blank');
  };

  const atualizarPrajied = async (alunoId: string, prajied: string) => {
    try {
      await adminApi.updateStudentGrade(alunoId, { prajied });
      alert(`Graduação alterada para ${prajied} com sucesso!`);
      carregarDashboard();
    } catch (error: any) {
      alert(error.response?.data?.erro || 'Erro ao atualizar Prajied.');
    }
  };

  const atualizarPlanoAluno = async (alunoId: string, plano: string) => {
    try {
      await adminApi.updateStudent(alunoId, { plano });
      alert(`Plano do aluno alterado para "${plano}" com sucesso!`);
      carregarDashboard();
    } catch (error: any) {
      alert(error.response?.data?.erro || 'Erro ao atualizar plano do aluno.');
    }
  };

  const handleCobrar = (aluno: any) => {
    if (!aluno.telefone) {
      alert(`O aluno ${aluno.nome} não possui número de telefone cadastrado.`);
      return;
    }
    const dias = aluno.diasVencimento;
    let msg = '';
    if (isDiariaOuConvenio(aluno.plano)) {
      msg = `Olá ${aluno.nome}, aqui é do CT BORÜ Muay Thai! Tudo bem? Passando para saber quando você vem treinar conosco esta semana! Qualquer dúvida sobre os horários ou validação de passe (Wellhub/TotalPass/Diária), estamos à disposição. Oss!`;
    } else if (dias === null) {
      msg = `Olá ${aluno.nome}, aqui é do CT BORÜ Muay Thai! Tudo bem? Passando para regularizar sua matrícula presencialmente no balcão.`;
    } else if (dias < 0) {
      msg = `Olá ${aluno.nome}, tudo bem? Aqui é do CT BORÜ. Sua mensalidade venceu há ${Math.abs(dias)} dias. Por favor, acerte presencialmente na recepção ou via PIX (+55 69 9238-4491) para manter seu acesso aos treinos!`;
    } else if (dias === 0) {
      msg = `Olá ${aluno.nome}, passando para avisar que sua mensalidade no CT BORÜ vence hoje! O acerto pode ser feito na recepção no início do treino.`;
    } else {
      msg = `Olá ${aluno.nome}, tudo bem? Passando para lembrar que sua mensalidade no CT BORÜ vence em ${dias} dias. Bons treinos!`;
    }
    window.open(formatarWhatsUrl(aluno.telefone, msg), '_blank');
  };

  // ==========================================
  // CALENDÁRIO & FREQUÊNCIA DETALHADA
  // ==========================================
  const abrirCalendarioAluno = async (aluno: any) => {
    setAlunoSelecionado(aluno);
    setCalendarioDados(null);
    setLoadingCalendario(true);
    const mes = new Date().getMonth() + 1;
    const ano = new Date().getFullYear();
    setMesCalendario(mes);
    setAnoCalendario(ano);
    await carregarDadosCalendario(aluno.id, mes, ano);
  };

  const carregarDadosCalendario = async (alunoId: string, mes: number, ano: number) => {
    setLoadingCalendario(true);
    try {
      const res = await adminApi.getStudentCalendar(alunoId, { mes, ano });
      setCalendarioDados(res.data);
    } catch (error) {
      console.error('Erro ao carregar calendário do aluno', error);
    } finally {
      setLoadingCalendario(false);
    }
  };

  const mudarMesCalendario = (delta: number) => {
    const { mes: novoMes, ano: novoAno } = shiftMonthYear(mesCalendario, anoCalendario, delta);
    setMesCalendario(novoMes);
    setAnoCalendario(novoAno);
    if (alunoSelecionado) {
      carregarDadosCalendario(alunoSelecionado.id, novoMes, novoAno);
    }
  };

  const abrirAcaoDia = (dataIso: string) => {
    setDiaSelecionadoAcao(dataIso);
    const presencasDoDia = calendarioDados?.presencasPorDia?.[dataIso] || [];
    const presencaAtual = presencasDoDia[0];
    setStatusAcaoDia(presencaAtual?.status || 'PRESENTE');
    setJustificativaInput(presencaAtual?.justificativa || '');
    setTipoJustificativaInput(presencaAtual?.tipoJustificativa || 'DOENCA');
    setModalAcaoDia(true);
  };

  const salvarPresencaNoDia = async () => {
    if (!alunoSelecionado || !diaSelecionadoAcao) return;
    try {
      await adminApi.saveStudentAttendance(alunoSelecionado.id, {
        data: diaSelecionadoAcao,
        status: statusAcaoDia,
        justificativa: justificativaInput || null,
        tipoJustificativa: statusAcaoDia === 'DOENCA' ? 'DOENCA' : (statusAcaoDia === 'JUSTIFICADO' ? tipoJustificativaInput : null)
      });
      setModalAcaoDia(false);
      carregarDadosCalendario(alunoSelecionado.id, mesCalendario, anoCalendario);
      carregarDashboard();
    } catch (error) {
      alert('Erro ao salvar frequência.');
    }
  };

  const removerPresencaDoDia = async () => {
    if (!alunoSelecionado || !diaSelecionadoAcao) return;
    if (confirm('Deseja remover o registro de frequência deste dia?')) {
      try {
        await adminApi.deleteStudentAttendance(alunoSelecionado.id, { data: diaSelecionadoAcao });
        setModalAcaoDia(false);
        carregarDadosCalendario(alunoSelecionado.id, mesCalendario, anoCalendario);
        carregarDashboard();
      } catch (error) {
        alert('Erro ao remover registro.');
      }
    }
  };

  // ==========================================
  // CONFIRMAÇÃO DE CHECK-IN RÁPIDO & EM LOTE
  // ==========================================
  const handleAlterarStatusPresenca = async (presencaId: string, novoStatus: string) => {
    try {
      await adminApi.updateAttendanceStatus(presencaId, {
        status: novoStatus
      });
      setPresencas(prev => prev.map(p => p.id === presencaId ? { ...p, status: novoStatus } : p));
      if (alunoSelecionado) {
        carregarDadosCalendario(alunoSelecionado.id, mesCalendario, anoCalendario);
      }
      if (frequenciaGeral) {
        carregarFrequenciaGeral(mesFrequenciaGeral, anoFrequenciaGeral);
      }
    } catch (error) {
      alert('Erro ao atualizar presença.');
    }
  };

  const handleMarcarTodosAgendados = async () => {
    const agendados = presencas.filter(p => p.status === 'AGENDADO');
    if (agendados.length === 0) {
      alert('Não há presenças pendentes com status "AGENDADO" para marcar.');
      return;
    }
    if (confirm(`Confirmar presença de TODOS os ${agendados.length} alunos agendados em 1 clique?`)) {
      setLoteLoading(true);
      try {
        await adminApi.batchUpdateAttendance({
          presencaIds: agendados.map(p => p.id),
          status: 'PRESENTE'
        });
        alert(`Sucesso! ${agendados.length} presenças foram validadas como PRESENTES!`);
        carregarDashboard();
        carregarFrequenciaGeral(mesFrequenciaGeral, anoFrequenciaGeral);
      } catch (error) {
        alert('Erro ao confirmar lote de presenças.');
      } finally {
        setLoteLoading(false);
      }
    }
  };

  const handleMarcarLoteStatus = async (status: string) => {
    if (selecionadosLote.length === 0) {
      alert('Selecione pelo menos um registro na tabela.');
      return;
    }
    setLoteLoading(true);
    try {
      await adminApi.batchUpdateAttendance({
        presencaIds: selecionadosLote,
        status
      });
      alert(`${selecionadosLote.length} presenças atualizadas para ${status}!`);
      setSelecionadosLote([]);
      carregarDashboard();
      carregarFrequenciaGeral(mesFrequenciaGeral, anoFrequenciaGeral);
    } catch (error) {
      alert('Erro ao atualizar presenças em lote.');
    } finally {
      setLoteLoading(false);
    }
  };

  // ==========================================
  // CALENDÁRIO GERAL DA ACADEMIA
  // ==========================================
  const carregarFrequenciaGeral = async (mes: number, ano: number) => {
    setLoadingFrequenciaGeral(true);
    try {
      const res = await adminApi.getGeneralAttendance({ mes, ano });
      setFrequenciaGeral(res.data);
    } catch (error) {
      console.error('Erro ao carregar frequência geral da academia', error);
    } finally {
      setLoadingFrequenciaGeral(false);
    }
  };

  const mudarMesFrequenciaGeral = (delta: number) => {
    const { mes: novoMes, ano: novoAno } = shiftMonthYear(
      mesFrequenciaGeral,
      anoFrequenciaGeral,
      delta
    );
    setMesFrequenciaGeral(novoMes);
    setAnoFrequenciaGeral(novoAno);
    carregarFrequenciaGeral(novoMes, novoAno);
  };

  const handleLancarPresencaDiaGeral = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!alunoLancarDia || !diaSelecionadoGeral) return;
    try {
      await adminApi.saveStudentAttendance(alunoLancarDia, {
        data: diaSelecionadoGeral,
        status: statusLancarDia,
        justificativa: justificativaLancarDia || null,
        tipoJustificativa: statusLancarDia === 'DOENCA' ? 'DOENCA' : (statusLancarDia === 'JUSTIFICADO' ? 'TRABALHO' : null)
      });
      alert('Presença lançada com sucesso no calendário da academia!');
      setModalLancarDia(false);
      setAlunoLancarDia('');
      setJustificativaLancarDia('');
      carregarFrequenciaGeral(mesFrequenciaGeral, anoFrequenciaGeral);
      carregarDashboard();
    } catch (error) {
      alert('Erro ao registrar presença no calendário.');
    }
  };

  const handleLancarPresencaLoteDiaGeral = async () => {
    if (alunosSelecionadosDia.length === 0) {
      alert('Selecione pelo menos 1 aluno na tabela para lançar em lote.');
      return;
    }
    if (!diaSelecionadoGeral) return;

    setSalvandoLoteDia(true);
    try {
      const tipoJust = statusLancarDia === 'DOENCA' ? 'DOENCA' : (statusLancarDia === 'JUSTIFICADO' ? 'TRABALHO' : null);
      try {
        await adminApi.batchSaveGeneralAttendance({
          alunoIds: alunosSelecionadosDia,
          data: diaSelecionadoGeral,
          status: statusLancarDia,
          justificativa: justificativaLancarDia || null,
          tipoJustificativa: tipoJust,
        });
      } catch {
        // Fallback caso a rota em lote ainda esteja atualizando no servidor
        for (const aId of alunosSelecionadosDia) {
          await adminApi.saveStudentAttendance(aId, {
            data: diaSelecionadoGeral,
            status: statusLancarDia,
            justificativa: justificativaLancarDia || null,
            tipoJustificativa: tipoJust,
          });
        }
      }
      alert(`✅ Sucesso! ${alunosSelecionadosDia.length} aluno(s) foram lançados como ${statusLancarDia} no dia ${new Date(diaSelecionadoGeral + 'T12:00:00').toLocaleDateString('pt-BR')}!`);
      setAlunosSelecionadosDia([]);
      setJustificativaLancarDia('');
      setModalLancarDia(false);
      carregarFrequenciaGeral(mesFrequenciaGeral, anoFrequenciaGeral);
      carregarDashboard();
    } catch (error) {
      alert('Erro ao registrar presenças em lote.');
    } finally {
      setSalvandoLoteDia(false);
    }
  };

  const handleLancarAlunoRapidoNaTabela = async (alunoId: string, statusRapido = 'PRESENTE') => {
    if (!diaSelecionadoGeral) return;
    try {
      await adminApi.saveStudentAttendance(alunoId, {
        data: diaSelecionadoGeral,
        status: statusRapido,
        justificativa: justificativaLancarDia || null,
        tipoJustificativa: statusRapido === 'DOENCA' ? 'DOENCA' : null,
      });
      carregarFrequenciaGeral(mesFrequenciaGeral, anoFrequenciaGeral);
      carregarDashboard();
    } catch {
      alert('Erro ao lançar aluno rapidamente.');
    }
  };

  const handleMensagemAssiduidade = (aluno: any) => {
    if (!aluno.telefone) {
      alert(`O aluno ${aluno.nome} não possui telefone cadastrado.`);
      return;
    }
    const msg = `Olá ${aluno.nome}, tudo bem? Aqui é da equipe do CT BORÜ Muay Thai! Sentimos sua falta nos treinos recentemente. Tá tudo certinho por aí? Esperamos você de volta ao tatame para continuarmos evoluindo juntos! Se precisar de algum ajuste nos seus horários, estamos à disposição. Oss! 🥊`;
    window.open(formatarWhatsUrl(aluno.telefone, msg), '_blank');
  };

  const handleChamarDeVolta = (aluno: any) => {
    if (!aluno.telefone) {
      alert(`O aluno ${aluno.nome} não possui telefone cadastrado.`);
      return;
    }
    const dias = aluno.diasSemTreinar ?? 18;
    const semanas = Math.max(2, Math.floor(dias / 7));
    const msg = `Fala ${aluno.nome}! Aqui é o Mestre Felipe Borü do CT BORÜ Muay Thai. 🥊🐺\n\nNotamos que você está há cerca de ${semanas} semanas (${dias} dias) sem vir aos treinos no tatame. Tá tudo bem por aí?\n\nSeu lugar no treino continua reservado e a equipe tá sentindo falta da sua energia nos treinos! Quando você volta para afiar os golpes e manter o ritmo no Muay Thai?\n\nSe precisar de qualquer apoio ou ajuste nos seus horários, conta com a gente. Te esperamos no próximo treino! Oss! 🥋🔥`;
    window.open(formatarWhatsUrl(aluno.telefone, msg), '_blank');
  };

  // ==========================================
  // LEADS & AULAS EXPERIMENTAIS
  // ==========================================
  const marcarAulaRealizada = async (agendamentoId: string) => {
    if (confirm('Confirmar que a pessoa realizou a aula experimental?')) {
      try {
        await adminApi.updateAppointment(agendamentoId, { status: 'REALIZADA' });
        carregarDashboard();
        setSubAbaExperimental('posAula');
      } catch (error) {
        alert('Erro ao atualizar agendamento.');
      }
    }
  };

  const converterLeadEmAluno = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadParaConverter) return;
    if (!formMatricula.nome.trim()) {
      alert('Por favor, informe o nome do aluno.');
      return;
    }
    setSalvandoMatricula(true);
    try {
      const response = await adminApi.convertAppointment(leadParaConverter.id, {
        nome: formMatricula.nome.trim(),
        telefone: formMatricula.telefone.trim(),
        cpf: formMatricula.cpf.trim(),
        email: formMatricula.email.trim() || null,
        modalidade: formMatricula.modalidade,
        graduacao: formMatricula.graduacao,
        prajied: formMatricula.prajied,
        plano: formMatricula.plano,
        valorMensalidade: formMatricula.valorMensalidade,
        data_de_adesao: formMatricula.dataAdesao,
        dataVencimento: formMatricula.dataVencimento,
        is_bolsista: formMatricula.isBolsista,
        senha: formMatricula.senha,
        observacao: formMatricula.observacao
      });

      // Atualizar estado local imediatamente para sumir da lista de experimentais
      setAgendamentos((prev: any) => {
        if (!prev) return prev;
        return {
          ...prev,
          pendentes: prev.pendentes ? prev.pendentes.filter((a: any) => a.id !== leadParaConverter.id) : [],
          posAula: prev.posAula ? prev.posAula.filter((a: any) => a.id !== leadParaConverter.id) : []
        };
      });

      alert(`🎓 Parabéns! ${formMatricula.nome} agora é um aluno matriculado com sucesso!\n\nDados de Acesso:\n• Login/CPF: ${formMatricula.cpf || 'Cadastrado'}\n• Senha Provisória: ${response.data.senhaTemporaria || formMatricula.senha}\n\nO aluno já foi transferido para a tabela de Alunos Matriculados e removido dos experimentais.`);
      setLeadParaConverter(null);
      await carregarDashboard();
      setAbaAtiva('alunos');
    } catch (error: any) {
      const msg = error.response?.data?.erro || 'Erro ao converter lead em aluno.';
      alert(msg);
    } finally {
      setSalvandoMatricula(false);
    }
  };

  // ==========================================
  // TELA DE LOGIN DO ADMIN / ATENDIMENTO / PROFESSOR
  // ==========================================
  if (!isLoggedIn) {
    const isModoProf = modoLogin === 'PROFESSOR';
    const isModoAtend = modoLogin === 'ATENDENTE';
    return (
      <div className="fixed inset-0 bg-[#0B0B0C]/85 backdrop-blur-[2px] flex items-center justify-center z-[9999] px-4 relative overflow-hidden">
        <div className="bg-[#141416]/95 backdrop-blur-md border border-zinc-800 p-6 sm:p-8 rounded-3xl w-full max-w-md shadow-2xl relative z-10">
          {/* SELETOR DE MODO (PROFESSOR vs ATENDIMENTO vs ADMINISTRADOR) */}
          <div className="grid grid-cols-3 gap-1.5 bg-[#0E0E11] p-1.5 rounded-2xl border border-zinc-800 mb-5">
            <button
              type="button"
              onClick={() => setModoLogin('PROFESSOR')}
              className={`py-2.5 px-2 rounded-xl text-[11px] font-black uppercase tracking-wider transition flex items-center justify-center gap-1.5 ${
                isModoProf
                  ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/60'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <img src="/icon-professor.png" alt="" className="w-4 h-4 object-contain" />
              <span>Professor</span>
            </button>
            <button
              type="button"
              onClick={() => setModoLogin('ATENDENTE')}
              className={`py-2.5 px-2 rounded-xl text-[11px] font-black uppercase tracking-wider transition flex items-center justify-center gap-1.5 ${
                isModoAtend
                  ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-950/60'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <span>🎧</span>
              <span>Atendimento</span>
            </button>
            <button
              type="button"
              onClick={() => setModoLogin('ADMIN')}
              className={`py-2.5 px-2 rounded-xl text-[11px] font-black uppercase tracking-wider transition flex items-center justify-center gap-1.5 ${
                !isModoProf && !isModoAtend
                  ? 'bg-amber-500 text-black shadow-lg shadow-amber-950/60'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <img src="/icon-admin.png" alt="" className="w-4 h-4 object-contain" />
              <span>Admin</span>
            </button>
          </div>

          <div className="text-center mb-6">
            <div className="relative inline-block mb-3">
              <div className={`w-20 h-20 rounded-2xl p-2.5 flex items-center justify-center border-2 shadow-2xl transition-all ${
                isModoProf
                  ? 'bg-emerald-950/40 border-emerald-500 shadow-emerald-950/80'
                  : isModoAtend
                  ? 'bg-cyan-950/40 border-cyan-500 shadow-cyan-950/80'
                  : 'bg-amber-950/40 border-amber-500 shadow-amber-950/80'
              }`}>
                {isModoAtend ? (
                  <span className="text-4xl">🎧</span>
                ) : (
                  <img 
                    src={isModoProf ? "/icon-professor.png" : "/icon-admin.png"} 
                    alt="Perfil BORÜ" 
                    className="w-full h-full object-contain filter drop-shadow-[0_4px_10px_rgba(0,0,0,0.6)]" 
                  />
                )}
              </div>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-wider mb-1">
              {isModoProf
                ? 'PORTAL DO PROFESSOR'
                : isModoAtend
                ? 'CENTRAL DE ATENDIMENTO'
                : 'PAINEL ADMINISTRADOR'}
            </h1>
            <p className={`font-bold text-xs uppercase tracking-widest ${
              isModoProf ? 'text-emerald-400' : isModoAtend ? 'text-cyan-400' : 'text-amber-400'
            }`}>
              {isModoProf
                ? 'Mestres, Instrutores & Chamada'
                : isModoAtend
                ? 'Recepção, Matrículas & Check-ins'
                : 'Diretoria & Gestão Executiva'}
            </p>
            <p className="text-zinc-400 text-xs mt-1">
              {isModoProf
                ? 'Chamada diária em duas colunas, presença de turmas e avaliação experimental'
                : isModoAtend
                ? 'Acesso exclusivo para matrículas, gestão de alunos, aulas experimentais e check-ins'
                : 'Gestão Financeira (OPEX/CAPEX), Matrículas, Equipe e Controle Geral'}
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-zinc-400 text-xs font-semibold mb-1">
                {isModoProf
                  ? 'CPF do Professor / Mestre'
                  : isModoAtend
                  ? 'CPF ou E-mail do Atendente'
                  : 'Login ou E-mail de Administrador'}
              </label>
              <input 
                type="text" 
                value={loginInput}
                onChange={(e) => setLoginInput(e.target.value)}
                className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-red-500 transition text-sm"
                placeholder={isModoProf ? 'Digite seu CPF (com ou sem pontos)' : 'Usuário ou E-mail'}
                required
              />
              <p className="text-[11px] text-zinc-500 mt-1">
                {isModoProf
                  ? '* Informe seu CPF cadastrado pela administração do CT Borü.'
                  : '* Acesso restrito à diretoria e gestores credenciados.'}
              </p>
            </div>
            <div>
              <label className="block text-zinc-400 text-xs font-semibold mb-1">Senha de Acesso</label>
              <div className="relative">
                <input 
                  type={mostrarSenhaLogin ? "text" : "password"} 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-xl px-4 py-3 pr-11 text-white focus:outline-none focus:border-red-500 transition text-sm"
                  placeholder="Sua senha de acesso"
                  required
                />
                <button
                  type="button"
                  onClick={() => setMostrarSenhaLogin(!mostrarSenhaLogin)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white transition p-1"
                  title={mostrarSenhaLogin ? "Ocultar senha" : "Ver senha"}
                  aria-label={mostrarSenhaLogin ? "Ocultar senha" : "Ver senha"}
                >
                  {mostrarSenhaLogin ? (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                    </svg>
                  ) : (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>
            <button 
              type="submit" 
              disabled={loginLoading}
              className={`w-full disabled:opacity-50 font-black py-3.5 rounded-xl transition transform active:scale-95 shadow-lg text-sm uppercase tracking-wider ${
                isModoProf
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/30'
                  : 'bg-red-600 hover:bg-red-500 text-white shadow-red-600/30'
              }`}
            >
              {loginLoading
                ? 'Verificando...'
                : isModoProf
                ? 'Entrar como Professor →'
                : 'Entrar como Administrador →'}
            </button>
          </form>

          <GoogleCpfAuthWidget
            mode="EQUIPE"
            buttonLabel="Entrar com Google (Equipe + CPF)"
            onSuccess={(data) => {
              if (data?.usuario) {
                setUsuarioLogado(data.usuario);
                setIsLoggedIn(true);
                if (data.usuario.cargo === 'PROFESSOR') {
                  setAbaAtiva('chamada_diaria');
                } else if (data.usuario.cargo === 'ATENDENTE') {
                  setAbaAtiva('alunos');
                }
              }
            }}
          />

          <Link to="/" className="block text-center mt-5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white text-xs font-bold transition">
            ← Voltar às 3 Opções do Aplicativo
          </Link>
        </div>
      </div>
    );
  }

  // Coleções filtradas para renderização ágil
  const alunosFiltrados = alunos.filter(a => {
    const termo = buscaAluno.trim().toLowerCase();
    const bateTexto = !termo ||
      (a.nome && a.nome.toLowerCase().includes(termo)) ||
      (a.cpf && a.cpf.toLowerCase().includes(termo)) ||
      (a.telefone && a.telefone.includes(termo));
    if (!bateTexto) return false;

    if (filtroAssiduidade === 'TODOS') return true;
    if (filtroAssiduidade === 'ATIVO') return (a.statusAtividade === 'ATIVO' || (a.diasSemTreinar !== undefined && a.diasSemTreinar < 14));
    if (filtroAssiduidade === 'INATIVO') return (a.statusAtividade === 'INATIVO' || (a.diasSemTreinar !== undefined && a.diasSemTreinar >= 14));
    if (filtroAssiduidade === 'DIARIA') return isDiariaOuConvenio(a.plano);
    if (filtroAssiduidade === 'ALTA') return a.statusAssiduidade === 'ALTA';
    if (filtroAssiduidade === 'REGULAR') return a.statusAssiduidade === 'REGULAR';
    if (filtroAssiduidade === 'RISCO') return a.statusAssiduidade === 'RISCO';
    return true;
  });

  const presencasFiltradas = presencas.filter(p => {
    if (filtroChamada !== 'TODOS' && p.status !== filtroChamada) return false;
    const isPrimeiro = Boolean(
      p.isPrimeiroCheckin || p.tagPerfilAcesso === 'Fez seu primeiro check-in' || p.numeroAcesso === 1
    );
    if (filtroPerfilCheckin === 'PRIMEIRO_CHECKIN' && !isPrimeiro) return false;
    if (filtroPerfilCheckin === 'RECORRENTE' && isPrimeiro) return false;
    if (buscaPresenca.trim()) {
      const termo = buscaPresenca.trim().toLowerCase();
      const nome = (p.aluno?.nome || '').toLowerCase();
      const plano = (p.aluno?.plano || '').toLowerCase();
      const titulo = (p.evento?.titulo || '').toLowerCase();
      if (!nome.includes(termo) && !plano.includes(termo) && !titulo.includes(termo)) {
        return false;
      }
    }
    return true;
  });

  // ==========================================
  // PAINEL LOGADO
  // ==========================================
  return (
    <div className="min-h-screen bg-[#0B0B0C] text-zinc-100 font-sans p-3 sm:p-6 pb-20 relative z-10">
      <div className="max-w-7xl mx-auto space-y-6">

        {/* BARRA SUPERIOR & PERFIL DO USUÁRIO */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800 pb-5">
          <div className="flex items-center gap-3">
            {usuarioLogado?.fotoPerfilUrl ? (
              <img 
                src={usuarioLogado.fotoPerfilUrl} 
                alt={usuarioLogado.nome} 
                className="w-12 h-12 rounded-full border-2 border-amber-500 shadow-md object-cover flex-shrink-0" 
              />
            ) : (
              <img 
                src={usuarioLogado?.cargo === 'ADMIN' ? "/icon-admin.png" : "/icon-professor.png"} 
                alt="BORÜ" 
                className={`w-12 h-12 rounded-2xl p-1 bg-zinc-900 border-2 shadow-md object-contain flex-shrink-0 ${
                  usuarioLogado?.cargo === 'ADMIN' ? 'border-amber-500/50' : 'border-emerald-500/50'
                }`} 
              />
            )}
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl sm:text-3xl font-black tracking-wider text-white">
                  PAINEL <span className="text-red-600">BORÜ</span>
                </h1>
                {usuarioLogado?.cargo === 'ADMIN' ? (
                  <>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center gap-1.5">
                      <img src="/icon-admin.png" alt="" className="w-4 h-4 object-contain inline-block" />
                      <span>ADMINISTRADOR</span>
                    </span>
                    {(usuarioLogado?.is_dev || usuarioLogado?.email === 'brgadmin@boru.com') && (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-red-600/30 text-red-300 border border-red-500/50 flex items-center gap-1">
                        💻 ADMIN DEV (BrgAdmin)
                      </span>
                    )}
                  </>
                ) : usuarioLogado?.cargo === 'ATENDENTE' ? (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 flex items-center gap-1.5">
                    <span>🎧</span>
                    <span>ATENDIMENTO & RECEPÇÃO</span>
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5">
                    <img src="/icon-professor.png" alt="" className="w-4 h-4 object-contain inline-block" />
                    <span>PROFESSOR</span>
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <p className="text-zinc-400 text-xs sm:text-sm">
                  Olá, <strong className="text-white">{usuarioLogado?.nome}</strong> ({usuarioLogado?.prajied || 'Prajied Oficial'})
                </p>
                <button
                  onClick={() => abrirModalEdicaoProf(usuarioLogado)}
                  className="px-2 py-0.5 rounded bg-zinc-800/80 hover:bg-zinc-700 text-[11px] text-amber-400 hover:text-amber-300 font-semibold border border-amber-500/30 flex items-center gap-1 transition"
                  title="Editar minhas informações de perfil, foto e dados"
                >
                  <span>✏️</span> Editar meus dados
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            {usuarioLogado?.cargo === 'ADMIN' && (
              <>
                <button
                  type="button"
                  onClick={exportarExcelCompleto1Clique}
                  disabled={exportingQuickXlsx}
                  className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black transition flex items-center gap-1.5 shadow-md shadow-emerald-950/40"
                  title="Baixar planilha Excel (.xlsx) completa em 1 clique com abas separadas (Resumo Geral, Alunos, Financeiro/Planos)"
                >
                  <span>📊</span>
                  <span>{exportingQuickXlsx ? 'Gerando .xlsx...' : 'Exportar Excel (.xlsx)'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowManagementReportModal(true)}
                  className="px-3.5 py-2 rounded-lg bg-zinc-800/90 hover:bg-zinc-700 text-xs font-bold text-cyan-300 hover:text-white transition border border-cyan-500/30 flex items-center gap-1.5 shadow-sm"
                  title="Abrir Relatório Gerencial para Impressão / PDF e filtros rápidos de exportação"
                >
                  <span>🖨️</span>
                  <span>Relatório & PDF</span>
                </button>
              </>
            )}
            <button 
              onClick={() => abrirModalEdicaoProf(usuarioLogado)}
              className="px-3 py-2 rounded-lg bg-zinc-800/90 hover:bg-zinc-700 text-xs font-bold text-amber-400 hover:text-amber-300 transition border border-amber-500/30 flex items-center gap-1.5 shadow-sm"
              title="Editar minhas informações de perfil, foto e dados"
            >
              <span>👤</span> Meu Perfil
            </button>
            <button 
              onClick={() => setShowModal(true)}
              className="px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-red-900/30"
            >
              <span>➕ Novo Aluno</span>
            </button>
            <button 
              onClick={() => { setIsLoggedIn(false); setUsuarioLogado(null); }}
              className="px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-zinc-300 transition"
            >
              Sair
            </button>
          </div>
        </header>

        {/* CARDS DE MÉTRICAS (7 EM LINHA UNIFORME - SEM QUADRADINHO ISOLADO EMBAIXO) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 sm:gap-2.5">
          {/* 1. TOTAL DE ALUNOS */}
          <div 
            onClick={() => { setAbaAtiva('alunos'); setFiltroAssiduidade('TODOS'); }}
            className="bg-[#141416] border border-zinc-800 hover:border-zinc-700 rounded-xl p-2.5 sm:p-3 cursor-pointer transition group min-w-0"
            title="Ver todos os alunos matriculados"
          >
            <p className="text-zinc-400 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider mb-0.5 group-hover:text-white transition truncate">Total de Alunos</p>
            <p className="text-xl sm:text-2xl font-black text-white">{metricas.totalAlunos}</p>
            <span className="text-[9px] sm:text-[10px] text-zinc-500 block mt-0.5 group-hover:text-zinc-400 transition truncate">Matriculados →</span>
          </div>

          {/* 2. ALUNOS ATIVOS */}
          <div 
            onClick={() => { setAbaAtiva('alunos'); setFiltroAssiduidade('ATIVO'); }}
            className="bg-[#141416] border border-zinc-800 hover:border-emerald-500/60 rounded-xl p-2.5 sm:p-3 cursor-pointer transition group min-w-0"
            title="Ver alunos ativos nos treinos"
          >
            <div className="flex items-center justify-between">
              <p className="text-zinc-400 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider mb-0.5 group-hover:text-emerald-400 transition truncate">Alunos Ativos</p>
              <span className="text-xs">🟢</span>
            </div>
            <p className="text-xl sm:text-2xl font-black text-emerald-400">
              {metricas.alunosAtivos || alunos.filter(a => a.statusAtividade === 'ATIVO' || (a.diasSemTreinar !== undefined && a.diasSemTreinar < 14)).length}
            </p>
            <span className="text-[9px] sm:text-[10px] text-zinc-500 block mt-0.5 group-hover:text-emerald-400/70 transition truncate">Treinando freq. →</span>
          </div>

          {/* 3. ALUNOS INATIVOS (2 A 3 SEMANAS SEM TREINAR) */}
          <div 
            onClick={() => { setAbaAtiva('alunos'); setFiltroAssiduidade('INATIVO'); }}
            className="bg-[#141416] border border-zinc-800 hover:border-amber-500/60 rounded-xl p-2.5 sm:p-3 cursor-pointer transition group min-w-0"
            title="Filtrar alunos inativos há 2 a 3 semanas sem treinar"
          >
            <div className="flex items-center justify-between">
              <p className="text-zinc-400 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider mb-0.5 group-hover:text-amber-400 transition truncate">Inativos (2-3 sem)</p>
              <span className="text-xs">⚠️</span>
            </div>
            <p className="text-xl sm:text-2xl font-black text-amber-400">
              {metricas.alunosInativos || alunos.filter(a => a.statusAtividade === 'INATIVO' || (a.diasSemTreinar !== undefined && a.diasSemTreinar >= 14)).length}
            </p>
            <span className="text-[9px] sm:text-[10px] text-zinc-500 block mt-0.5 group-hover:text-amber-400/70 transition truncate">Chamar Whats →</span>
          </div>

          {/* 4. EM DIA */}
          <div 
            onClick={() => { if (usuarioLogado?.cargo === 'ADMIN') setAbaAtiva('financeiro_gestao'); else setAbaAtiva('alunos'); }}
            className="bg-[#141416] border border-zinc-800 hover:border-green-600/50 rounded-xl p-2.5 sm:p-3 cursor-pointer transition group min-w-0"
            title="Ver assinaturas e mensalidades em dia"
          >
            <div className="flex items-center justify-between">
              <p className="text-zinc-400 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider mb-0.5 group-hover:text-green-400 transition truncate">Em Dia</p>
              <span className="text-xs">✅</span>
            </div>
            <p className="text-xl sm:text-2xl font-black text-green-500">{metricas.assinaturasAtivas}</p>
            <span className="text-[9px] sm:text-[10px] text-zinc-500 block mt-0.5 group-hover:text-green-400/70 transition truncate">Mensalidade ok →</span>
          </div>

          {/* 5. ATRASADOS / PENDENTES */}
          <div 
            onClick={() => { if (usuarioLogado?.cargo === 'ADMIN') setAbaAtiva('financeiro_gestao'); else setAbaAtiva('alunos'); }}
            className="bg-[#141416] border border-zinc-800 hover:border-red-600/50 rounded-xl p-2.5 sm:p-3 cursor-pointer transition group min-w-0"
            title="Ver inadimplências e pendências"
          >
            <div className="flex items-center justify-between">
              <p className="text-zinc-400 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider mb-0.5 group-hover:text-red-400 transition truncate">Atrasados / Pend.</p>
              <span className="text-xs">🚨</span>
            </div>
            <p className="text-xl sm:text-2xl font-black text-red-500">{metricas.inadimplentes}</p>
            <span className="text-[9px] sm:text-[10px] text-zinc-500 block mt-0.5 group-hover:text-red-400/70 transition truncate">Vencidas →</span>
          </div>

          {/* 6. ASSIDUIDADE GERAL */}
          <div 
            onClick={() => setAbaAtiva('chamada_diaria')}
            className="bg-[#141416] border border-zinc-800 hover:border-cyan-600/50 rounded-xl p-2.5 sm:p-3 cursor-pointer transition group min-w-0"
            title="Abrir Chamada & Frequência de hoje"
          >
            <div className="flex items-center justify-between">
              <p className="text-zinc-400 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider mb-0.5 group-hover:text-cyan-400 transition truncate">Assiduidade</p>
              <span className="text-xs">📊</span>
            </div>
            <p className="text-xl sm:text-2xl font-black text-cyan-400">{metricas.taxaPresencaMedia ?? 100}%</p>
            <span className="text-[9px] sm:text-[10px] text-zinc-500 block mt-0.5 group-hover:text-cyan-400/70 transition truncate">Freq. geral →</span>
          </div>

          {/* 7. ALUNOS EM RISCO (ALINHADO JUNTO AOS OUTROS 6 NA MESMA LINHA) */}
          <div 
            onClick={() => { setAbaAtiva('alunos'); setFiltroAssiduidade('RISCO'); }}
            className="bg-[#141416] border border-zinc-800 hover:border-amber-600/50 rounded-xl p-2.5 sm:p-3 cursor-pointer transition group min-w-0"
            title="Filtrar alunos em risco de evasão"
          >
            <div className="flex items-center justify-between">
              <p className="text-zinc-400 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider mb-0.5 group-hover:text-amber-400 transition truncate">Alunos em Risco</p>
              <span className="text-xs">⚠️</span>
            </div>
            <p className={`text-xl sm:text-2xl font-black ${(metricas.alunosEmRisco || 0) > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
              {metricas.alunosEmRisco || 0}
            </p>
            <span className="text-[9px] sm:text-[10px] text-zinc-500 block mt-0.5 group-hover:text-amber-400/70 transition truncate">Freq &lt; 50% →</span>
          </div>
        </div>

        {/* NAVEGAÇÃO MATRICIAL EM GRADE 4x2 RETO E ORGANIZADO (LAYOUT OFICIAL DO GUARDANAPO CT BORÜ) */}
        <div className="bg-[#111114]/95 border border-zinc-800/90 rounded-2xl p-2.5 sm:p-3.5 shadow-xl space-y-3">
          {/* GRADE RETO E UNIFORME (4x2 ADMIN | 3x2 PROFESSOR) */}
          <div className={`grid grid-cols-2 ${usuarioLogado?.cargo === 'ADMIN' ? 'md:grid-cols-4' : 'sm:grid-cols-3'} gap-2 sm:gap-2.5`}>
            {/* COLUNA 1 - LINHA 1: LEADS & AULAS EXP. */}
            <button 
              type="button"
              onClick={() => setAbaAtiva('agendamentos')}
              className={`h-12 sm:h-13 px-3 py-2 rounded-xl text-xs sm:text-[13px] font-bold transition-all flex items-center justify-center gap-2 border text-center ${
                abaAtiva === 'agendamentos'
                  ? 'bg-red-600 text-white border-red-500 shadow-lg shadow-red-950/50 ring-1 ring-red-400/40'
                  : 'bg-[#141416] text-zinc-300 hover:text-white border-zinc-800 hover:border-zinc-700 hover:bg-[#19191d]'
              }`}
              title="Acompanhar agendamentos e leads de aula experimental"
            >
              <span className="text-base sm:text-lg">🎯</span>
              <span className="truncate">Leads & Aulas Exp.</span>
              {agendamentos?.posAula?.length > 0 && (
                <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-black border border-emerald-500/30">
                  {agendamentos.posAula.length}
                </span>
              )}
            </button>

            {/* COLUNA 2 - LINHA 1: ALUNOS */}
            <button 
              type="button"
              onClick={() => setAbaAtiva('alunos')}
              className={`h-12 sm:h-13 px-3 py-2 rounded-xl text-xs sm:text-[13px] font-bold transition-all flex items-center justify-center gap-2 border text-center ${
                abaAtiva === 'alunos'
                  ? 'bg-red-600 text-white border-red-500 shadow-lg shadow-red-950/50 ring-1 ring-red-400/40'
                  : 'bg-[#141416] text-zinc-300 hover:text-white border-zinc-800 hover:border-zinc-700 hover:bg-[#19191d]'
              }`}
              title="Gestão de alunos matriculados"
            >
              <span className="text-base sm:text-lg">👥</span>
              <span className="truncate">Alunos ({alunos.length})</span>
            </button>

            {/* COLUNA 3 - LINHA 1: PROFESSORES (EXCLUSIVO ADMIN) */}
            {usuarioLogado?.cargo === 'ADMIN' && (
              <button 
                type="button"
                onClick={() => setAbaAtiva('professores')}
                className={`h-12 sm:h-13 px-3 py-2 rounded-xl text-xs sm:text-[13px] font-bold transition-all flex items-center justify-center gap-2 border text-center ${
                  abaAtiva === 'professores'
                    ? 'bg-red-600 text-white border-red-500 shadow-lg shadow-red-950/50 ring-1 ring-red-400/40'
                    : 'bg-[#141416] text-zinc-300 hover:text-white border-zinc-800 hover:border-zinc-700 hover:bg-[#19191d]'
                }`}
                title="Professores, equipe e horários das turmas"
              >
                <span className="text-base sm:text-lg">👑</span>
                <span className="truncate">Professores</span>
              </button>
            )}

            {/* COLUNA 4 - LINHA 1: GESTÃO (EXCLUSIVO ADMIN) */}
            {usuarioLogado?.cargo === 'ADMIN' && (
              <button 
                type="button"
                onClick={() => setAbaAtiva('financeiro_gestao')}
                className={`h-12 sm:h-13 px-3 py-2 rounded-xl text-xs sm:text-[13px] font-bold transition-all flex items-center justify-center gap-2 border text-center ${
                  ['financeiro_gestao', 'caixa_diario', 'comissoes'].includes(abaAtiva)
                    ? 'bg-red-600 text-white border-red-500 shadow-lg shadow-red-950/50 ring-1 ring-red-400/40'
                    : 'bg-[#141416] text-zinc-300 hover:text-white border-zinc-800 hover:border-zinc-700 hover:bg-[#19191d]'
                }`}
                title="Gestão Financeira, Caixa Diário e Comissões"
              >
                <span className="text-base sm:text-lg">💰</span>
                <span className="truncate">Gestão</span>
              </button>
            )}

            {/* COLUNA 1 - LINHA 2: CHAMADA */}
            <button 
              type="button"
              onClick={() => setAbaAtiva('chamada_diaria')}
              className={`h-12 sm:h-13 px-3 py-2 rounded-xl text-xs sm:text-[13px] font-bold transition-all flex items-center justify-center gap-2 border text-center ${
                ['chamada_diaria', 'calendario_geral', 'presencas', 'ocupacao'].includes(abaAtiva)
                  ? 'bg-red-600 text-white border-red-500 shadow-lg shadow-red-950/50 ring-1 ring-red-400/40'
                  : 'bg-[#141416] text-zinc-300 hover:text-white border-zinc-800 hover:border-zinc-700 hover:bg-[#19191d]'
              }`}
              title="Chamada diária, frequência e ocupação de turmas"
            >
              <span className="text-base sm:text-lg">✅</span>
              <span className="truncate">Chamada</span>
            </button>

            {/* COLUNA 2 - LINHA 2: GAME (GAMIFICAÇÃO - OCULTO PARA ATENDENTE) */}
            {!isAtendente && (
              <button 
                type="button"
                onClick={() => setAbaAtiva('gamificacao')}
                className={`h-12 sm:h-13 px-3 py-2 rounded-xl text-xs sm:text-[13px] font-bold transition-all flex items-center justify-center gap-2 border text-center ${
                  abaAtiva === 'gamificacao'
                    ? 'bg-red-600 text-white border-red-500 shadow-lg shadow-red-950/50 ring-1 ring-red-400/40'
                    : 'bg-[#141416] text-zinc-300 hover:text-white border-zinc-800 hover:border-zinc-700 hover:bg-[#19191d]'
                }`}
                title="Trilha do Nak Muay, Conquistas e Graduações"
              >
                <span className="text-base sm:text-lg">🏆</span>
                <span className="truncate">Game</span>
              </button>
            )}

            {/* COLUNA 3 - LINHA 2: AVISOS */}
            <button 
              type="button"
              onClick={() => setAbaAtiva('avisos')}
              className={`h-12 sm:h-13 px-3 py-2 rounded-xl text-xs sm:text-[13px] font-bold transition-all flex items-center justify-center gap-2 border text-center ${
                abaAtiva === 'avisos'
                  ? 'bg-red-600 text-white border-red-500 shadow-lg shadow-red-950/50 ring-1 ring-red-400/40'
                  : 'bg-[#141416] text-zinc-300 hover:text-white border-zinc-800 hover:border-zinc-700 hover:bg-[#19191d]'
              }`}
              title="Mural de avisos para recepção e alunos"
            >
              <span className="text-base sm:text-lg">📢</span>
              <span className="truncate">Avisos ({avisos.length})</span>
            </button>

            {/* COLUNA 4 - LINHA 2: LOJA (ADMIN/PROF) OU RETIRADAS DE VOUCHERS (ATENDENTE) */}
            {isAtendente ? (
              <button 
                type="button"
                onClick={() => setAbaAtiva('resgates_loja')}
                className={`h-12 sm:h-13 px-3 py-2 rounded-xl text-xs sm:text-[13px] font-bold transition-all flex items-center justify-center gap-2 border text-center ${
                  abaAtiva === 'resgates_loja'
                    ? 'bg-red-600 text-white border-red-500 shadow-lg shadow-red-950/50 ring-1 ring-red-400/40'
                    : 'bg-[#141416] text-zinc-300 hover:text-white border-zinc-800 hover:border-zinc-700 hover:bg-[#19191d]'
                }`}
                title="Confirmar retirada de vouchers e recompensas na recepção"
              >
                <span className="text-base sm:text-lg">🎟️</span>
                <span className="truncate">Vouchers / Retiradas</span>
              </button>
            ) : (
              <button 
                type="button"
                onClick={() => setAbaAtiva('loja')}
                className={`h-12 sm:h-13 px-3 py-2 rounded-xl text-xs sm:text-[13px] font-bold transition-all flex items-center justify-center gap-2 border text-center ${
                  ['loja', 'resgates_loja'].includes(abaAtiva)
                    ? 'bg-red-600 text-white border-red-500 shadow-lg shadow-red-950/50 ring-1 ring-red-400/40'
                    : 'bg-[#141416] text-zinc-300 hover:text-white border-zinc-800 hover:border-zinc-700 hover:bg-[#19191d]'
                }`}
                title="Loja Borü, equipamentos e vouchers de resgate"
              >
                <span className="text-base sm:text-lg">🛍️</span>
                <span className="truncate">Loja</span>
              </button>
            )}
          </div>

          {/* ABAS COMPLEMENTARES DISCRETAS (ADMINISTRAÇÃO & DEV) */}
          {(usuarioLogado?.cargo === 'ADMIN' || usuarioLogado?.is_dev || usuarioLogado?.email === 'brgadmin@boru.com') && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-800/60">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAbaAtiva('boru_ia')}
                  className={`h-10 px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 border cursor-pointer ${
                    abaAtiva === 'boru_ia'
                      ? 'bg-red-600 text-white border-red-500 shadow-lg shadow-red-950/50 ring-1 ring-red-400/40'
                      : 'bg-[#141416] text-zinc-300 hover:text-white border-zinc-800 hover:border-zinc-700 hover:bg-[#19191d]'
                  }`}
                  title="Acompanhar todas as conversas do WhatsApp, simular atendimento e configurar a IA"
                >
                  <span className="text-sm">💬</span>
                  <span>WhatsApp & Atendimento IA</span>
                </button>

                <button
                  type="button"
                  onClick={() => setAbaAtiva('parceiros_anuncios')}
                  className={`h-10 px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 border cursor-pointer ${
                    abaAtiva === 'parceiros_anuncios'
                      ? 'bg-red-600 text-white border-red-500 shadow-lg shadow-red-950/50 ring-1 ring-red-400/40'
                      : 'bg-[#141416] text-amber-300 hover:text-white border-amber-500/30 hover:border-amber-500/60 hover:bg-[#19191d]'
                  }`}
                  title="Gerenciar Parceiros, Patrocinadores do Felipe, Empreendimentos de Alunos e Google Ads"
                >
                  <span className="text-sm">🤝</span>
                  <span>Parceiros, Patrocinadores & Google Ads</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowManagementReportModal(true)}
                  className="h-10 px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 border cursor-pointer bg-[#141416] text-emerald-300 hover:text-white border-emerald-500/30 hover:border-emerald-500/60 hover:bg-[#19191d]"
                  title="Exportar planilha Excel (.xlsx) ou imprimir Relatório Executivo em PDF"
                >
                  <span className="text-sm">📊</span>
                  <span>Exportar Excel (.xlsx) & Relatório PDF</span>
                </button>
              </div>

              {(usuarioLogado?.is_dev || usuarioLogado?.email === 'brgadmin@boru.com') && (
                <button 
                  type="button"
                  onClick={() => setAbaAtiva('dev_dashboard')}
                  className={`h-10 px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 border cursor-pointer ${
                    abaAtiva === 'dev_dashboard' 
                      ? 'bg-red-600 text-white border-red-500 shadow-lg shadow-red-950/50' 
                      : 'bg-[#141416] text-zinc-300 hover:text-white border-zinc-800 hover:border-zinc-700 hover:bg-[#19191d]'
                  }`}
                >
                  <span>💻 Dev Dashboard</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* MÓDULO DE CONVERSAS WHATSAPP & ATENDIMENTO IA (VISÍVEL PARA ADMIN E DEV) */}
        {abaAtiva === 'boru_ia' && (usuarioLogado?.cargo === 'ADMIN' || usuarioLogado?.is_dev || usuarioLogado?.email === 'brgadmin@boru.com') && (
          <BoruAiAutonomousTab usuarioLogado={usuarioLogado} />
        )}

        {/* MÓDULO DE MONETIZAÇÃO: PARCEIROS, PATROCINADORES & GOOGLE ADS */}
        {abaAtiva === 'parceiros_anuncios' && (usuarioLogado?.cargo === 'ADMIN' || usuarioLogado?.is_dev || usuarioLogado?.email === 'brgadmin@boru.com') && (
          <AdminPartnersTab />
        )}

        {/* MODAL DE RELATÓRIO GERENCIAL PARA IMPRESSÃO / PDF & EXPORTAÇÃO EXCEL COM FILTROS */}
        <ManagementReportModal
          isOpen={showManagementReportModal}
          onClose={() => setShowManagementReportModal(false)}
          alunos={alunos}
          metricas={metricas}
          presencas={presencas}
          agendamentos={agendamentos}
          professores={professores}
          usuarioLogadoNome={usuarioLogado?.nome || 'Administração CT Borü'}
        />

        {/* SUB-BARRA RETRÁTIL: MÓDULO DE GESTÃO (FINANCEIRO, CAIXA & COMISSÕES) */}
        {['financeiro_gestao', 'caixa_diario', 'comissoes'].includes(abaAtiva) && usuarioLogado?.cargo === 'ADMIN' && (
          <div className="bg-[#141416] border border-zinc-800 rounded-xl p-2.5 sm:p-3 shadow-md flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div className="flex items-center gap-2 overflow-x-auto boru-scrollbar w-full sm:w-auto pb-1 sm:pb-0">
              <span className="text-xs font-black text-zinc-400 uppercase tracking-wider mr-1 hidden sm:inline">Sub-módulo Gestão:</span>
              <button
                type="button"
                onClick={() => setAbaAtiva('financeiro_gestao')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap ${
                  abaAtiva === 'financeiro_gestao'
                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950/40'
                    : 'bg-[#1A1A1E] text-zinc-300 hover:text-white border border-zinc-800'
                }`}
              >
                <span>💰 Gestão Financeira & Baixa</span>
              </button>
              <button
                type="button"
                onClick={() => setAbaAtiva('caixa_diario')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap ${
                  abaAtiva === 'caixa_diario'
                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950/40'
                    : 'bg-[#1A1A1E] text-zinc-300 hover:text-white border border-zinc-800'
                }`}
              >
                <span>💵 Caixa Diário (Fechamento)</span>
              </button>
              <button
                type="button"
                onClick={() => setAbaAtiva('comissoes')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap ${
                  abaAtiva === 'comissoes'
                    ? 'bg-amber-600 text-white shadow-md shadow-amber-950/40'
                    : 'bg-[#1A1A1E] text-zinc-300 hover:text-white border border-zinc-800'
                }`}
              >
                <span>🥋 Comissões Professores</span>
              </button>
            </div>
            <span className="text-[11px] text-zinc-500 font-medium hidden md:inline">
              {abaAtiva === 'financeiro_gestao' && 'Controle de mensalidades, saídas e conciliação'}
              {abaAtiva === 'caixa_diario' && 'Abertura, sangrias e fechamento com conferência'}
              {abaAtiva === 'comissoes' && 'Cálculo de repasse aos professores por aula e aluno'}
            </span>
          </div>
        )}

        {/* SUB-BARRA RETRÁTIL: MÓDULO DE CHAMADA & FREQUÊNCIA */}
        {['chamada_diaria', 'calendario_geral', 'presencas', 'ocupacao'].includes(abaAtiva) && (
          <div className="bg-[#141416] border border-zinc-800 rounded-xl p-2.5 sm:p-3 shadow-md flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div className="flex items-center gap-2 overflow-x-auto boru-scrollbar w-full sm:w-auto pb-1 sm:pb-0">
              <span className="text-xs font-black text-zinc-400 uppercase tracking-wider mr-1 hidden sm:inline">Visão:</span>
              <button
                type="button"
                onClick={() => setAbaAtiva('chamada_diaria')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap ${
                  abaAtiva === 'chamada_diaria'
                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/30'
                    : 'bg-[#1A1A1E] text-zinc-400 hover:text-white border border-zinc-800'
                }`}
              >
                <span>✅ Chamada de Hoje (Split-List)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setAbaAtiva('calendario_geral');
                  if (!frequenciaGeral) {
                    carregarFrequenciaGeral(mesFrequenciaGeral, anoFrequenciaGeral);
                  }
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap ${
                  abaAtiva === 'calendario_geral'
                    ? 'bg-red-600 text-white shadow-md shadow-red-900/30'
                    : 'bg-[#1A1A1E] text-zinc-400 hover:text-white border border-zinc-800'
                }`}
              >
                <span>📅 Calendário Geral Mensal</span>
              </button>

              <button
                type="button"
                onClick={() => setAbaAtiva('presencas')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap ${
                  abaAtiva === 'presencas'
                    ? 'bg-red-600 text-white shadow-md shadow-red-900/30'
                    : 'bg-[#1A1A1E] text-zinc-400 hover:text-white border border-zinc-800'
                }`}
              >
                <span>📋 Histórico Check-ins ({presencas.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setAbaAtiva('ocupacao')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap ${
                  abaAtiva === 'ocupacao'
                    ? 'bg-red-600 text-white shadow-md shadow-red-900/30'
                    : 'bg-[#1A1A1E] text-zinc-400 hover:text-white border border-zinc-800'
                }`}
              >
                <span>🔥 Ocupação de Turmas</span>
              </button>
            </div>

            <span className="text-[11px] text-zinc-500 font-medium hidden md:inline">
              {abaAtiva === 'chamada_diaria' && 'Lista rápida: quem já treinou hoje e quem falta'}
              {abaAtiva === 'calendario_geral' && 'Frequência da academia dia a dia com roster completo'}
              {abaAtiva === 'presencas' && 'Tabela detalhada com filtros e ações em lote'}
              {abaAtiva === 'ocupacao' && 'Lotação máxima e capacidade das turmas por horário'}
            </span>
          </div>
        )}

        {/* SUB-BARRA RETRÁTIL: MÓDULO LOJA & MERCADO */}
        {['loja', 'resgates_loja'].includes(abaAtiva) && (
          <div className="bg-[#141416] border border-zinc-800 rounded-xl p-2.5 sm:p-3 shadow-md flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div className="flex items-center gap-2 overflow-x-auto boru-scrollbar w-full sm:w-auto pb-1 sm:pb-0">
              <span className="text-xs font-black text-zinc-400 uppercase tracking-wider mr-1 hidden sm:inline">Sub-módulo Loja:</span>
              {!isAtendente && (
                <button
                  type="button"
                  onClick={() => setAbaAtiva('loja')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap ${
                    abaAtiva === 'loja'
                      ? 'bg-red-600 text-white shadow-md shadow-red-950/40'
                      : 'bg-[#1A1A1E] text-zinc-300 hover:text-white border border-zinc-800'
                  }`}
                >
                  <span>🛍️ Produtos & Estoque</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setAbaAtiva('resgates_loja')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap ${
                  abaAtiva === 'resgates_loja'
                    ? 'bg-amber-500 text-black shadow-md font-black'
                    : 'bg-[#1A1A1E] text-zinc-300 hover:text-white border border-zinc-800'
                }`}
              >
                <span>🎟️ Vouchers & Retiradas de Pontos</span>
              </button>
            </div>
            <span className="text-[11px] text-zinc-500 font-medium hidden md:inline">
              Gerencie catálogo de produtos físicos e resgates de pontos dos alunos
            </span>
          </div>
        )}
        
        {/* MÓDULO 6: CHAMADA DIÁRIA SPLIT-LIST */}
        {abaAtiva === 'chamada_diaria' && (
          <SplitRollCallTab onRefreshDashboard={carregarDashboard} />
        )}

        {/* MÓDULO 5: GESTÃO FINANCEIRA & BAIXA MANUAL COM CALENDÁRIO */}
        {abaAtiva === 'financeiro_gestao' && usuarioLogado?.cargo === 'ADMIN' && (
          <FinancialDashboardTab
            onRefreshGlobal={carregarDashboard}
            usuarioLogadoNome={usuarioLogado?.nome || 'Administração'}
          />
        )}

        {/* MÓDULO 1: DEV DASHBOARD (EXCLUSIVO ADMINDEV / BRGADMIN) */}
        {abaAtiva === 'dev_dashboard' && (usuarioLogado?.is_dev || usuarioLogado?.email === 'brgadmin@boru.com') && (
          <DevDashboardTab usuarioLogado={usuarioLogado} />
        )}

        {/* CONTEÚDO DA ABA: ALUNOS */}
        {abaAtiva === 'alunos' && (
          <div className="bg-[#141416] border border-zinc-800 rounded-xl overflow-hidden shadow-xl space-y-4 p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                  <span>👥 Alunos Matriculados</span>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300">
                    {alunosFiltrados.length} de {alunos.length}
                  </span>
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Acompanhe frequência individual mensal, retenção de alunos e planos ativos.
                </p>
              </div>

              {/* BARRA DE PESQUISA RÁPIDA + EXPORTAÇÃO EXCEL DE ALUNOS & MÉDIAS */}
              <div className="w-full sm:w-auto flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={buscaAluno}
                  onChange={(e) => setBuscaAluno(e.target.value)}
                  placeholder="🔍 Buscar aluno por nome, CPF ou telefone..."
                  className="w-full sm:w-64 bg-[#1A1A1E] border border-zinc-700/80 rounded-lg px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-red-500 transition"
                />
                <button
                  type="button"
                  onClick={() =>
                    exportStudentsAnalyticsXlsx({
                      alunos: alunosFiltrados,
                      filtroAplicado: `${filtroAssiduidade}${buscaAluno ? ` (Busca: ${buscaAluno})` : ''}`,
                      emitidoPor: usuarioLogado?.nome || 'Administração CT Borü',
                    })
                  }
                  className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black transition flex items-center gap-1.5 shadow-md shadow-emerald-950/50 whitespace-nowrap"
                  title="Baixar planilha Excel (.xlsx) de Alunos com cálculo automático de Médias de Presença, Assiduidade, Ticket Médio e Resumo por Plano"
                >
                  <span>📊</span>
                  <span>Excel Alunos & Médias (.xlsx)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowManagementReportModal(true)}
                  className="px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 hover:text-white text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap"
                  title="Abrir Relatório Executivo para Impressão / PDF"
                >
                  <span>🖨️</span>
                  <span>Relatório PDF</span>
                </button>
              </div>
            </div>

            {/* FAIXA DE MÉDIAS E INDICADORES AO VIVO DOS ALUNOS FILTRADOS */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-[#111114] border border-zinc-800/80 rounded-xl p-3 text-xs">
              <div>
                <span className="text-[10px] font-bold uppercase text-zinc-500 block">Média de Presenças / Mês</span>
                <span className="text-sm sm:text-base font-black text-emerald-400">
                  {alunosFiltrados.length > 0
                    ? (
                        alunosFiltrados.reduce((acc, a) => acc + (Number(a.presencasMes) || 0), 0) /
                        alunosFiltrados.length
                      ).toFixed(1)
                    : '0.0'}{' '}
                  treinos/aluno
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-zinc-500 block">Média de Assiduidade</span>
                <span className="text-sm sm:text-base font-black text-cyan-400">
                  {alunosFiltrados.length > 0
                    ? (
                        alunosFiltrados.reduce((acc, a) => acc + (Number(a.porcentagemPresenca ?? 100) || 0), 0) /
                        alunosFiltrados.length
                      ).toFixed(1)
                    : '100.0'}
                  %
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-zinc-500 block">Média Dias s/ Treinar</span>
                <span className="text-sm sm:text-base font-black text-amber-400">
                  {alunosFiltrados.length > 0
                    ? (
                        alunosFiltrados.reduce((acc, a) => acc + (Number(a.diasSemTreinar ?? 0) || 0), 0) /
                        alunosFiltrados.length
                      ).toFixed(1)
                    : '0.0'}{' '}
                  dias
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-zinc-500 block">Ativos vs. Inativos (Filtro)</span>
                <span className="text-sm sm:text-base font-black text-white">
                  {
                    alunosFiltrados.filter(
                      (a) =>
                        a.statusAtividade === 'ATIVO' ||
                        (a.diasSemTreinar !== undefined && a.diasSemTreinar < 14)
                    ).length
                  }{' '}
                  ativos / {alunosFiltrados.length} total
                </span>
              </div>
            </div>

            {/* FILTROS DE ASSIDUIDADE E CATEGORIA (ATIVOS / INATIVOS) */}
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none text-xs">
              <button
                onClick={() => setFiltroAssiduidade('TODOS')}
                className={`px-3 py-1.5 rounded-lg font-bold transition whitespace-nowrap ${
                  filtroAssiduidade === 'TODOS'
                    ? 'bg-zinc-700 text-white shadow-md'
                    : 'bg-[#1A1A1E] text-zinc-400 hover:text-white border border-zinc-800'
                }`}
              >
                Todos ({alunos.length})
              </button>

              {/* FILTRO: ALUNOS ATIVOS */}
              <button
                onClick={() => setFiltroAssiduidade('ATIVO')}
                className={`px-3 py-1.5 rounded-lg font-bold transition whitespace-nowrap flex items-center gap-1.5 ${
                  filtroAssiduidade === 'ATIVO'
                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/40 ring-1 ring-emerald-400'
                    : 'bg-[#1A1A1E] text-emerald-400 hover:text-white border border-emerald-900/40'
                }`}
              >
                <span>🟢 Ativos (Em Treino)</span>
                <span className="text-[10px] bg-black/40 px-1.5 py-0.2 rounded-full font-black">
                  {alunos.filter(a => a.statusAtividade === 'ATIVO' || (a.diasSemTreinar !== undefined && a.diasSemTreinar < 14)).length}
                </span>
              </button>

              {/* FILTRO: ALUNOS INATIVOS (2 A 3 SEMANAS SEM TREINAR) */}
              <button
                onClick={() => setFiltroAssiduidade('INATIVO')}
                className={`px-3 py-1.5 rounded-lg font-bold transition whitespace-nowrap flex items-center gap-1.5 ${
                  filtroAssiduidade === 'INATIVO'
                    ? 'bg-amber-600 text-white shadow-md shadow-amber-900/40 ring-1 ring-amber-400'
                    : 'bg-[#1A1A1E] text-amber-400 hover:text-white border border-amber-900/40'
                }`}
              >
                <span>⚠️ Inativos (2 a 3 sem. s/ treinar)</span>
                <span className="text-[10px] bg-black/40 px-1.5 py-0.2 rounded-full font-black text-amber-200">
                  {alunos.filter(a => a.statusAtividade === 'INATIVO' || (a.diasSemTreinar !== undefined && a.diasSemTreinar >= 14)).length}
                </span>
              </button>

              <button
                onClick={() => setFiltroAssiduidade('ALTA')}
                className={`px-3 py-1.5 rounded-lg font-bold transition whitespace-nowrap flex items-center gap-1.5 ${
                  filtroAssiduidade === 'ALTA'
                    ? 'bg-green-600 text-white'
                    : 'bg-[#1A1A1E] text-green-400 hover:text-white border border-green-900/40'
                }`}
              >
                <span>⭐ Alta Presença (≥ 75%)</span>
                <span className="text-[10px] bg-black/40 px-1.5 py-0.2 rounded-full">
                  {alunos.filter(a => a.statusAssiduidade === 'ALTA').length}
                </span>
              </button>
              <button
                onClick={() => setFiltroAssiduidade('REGULAR')}
                className={`px-3 py-1.5 rounded-lg font-bold transition whitespace-nowrap flex items-center gap-1.5 ${
                  filtroAssiduidade === 'REGULAR'
                    ? 'bg-amber-600 text-white'
                    : 'bg-[#1A1A1E] text-amber-400 hover:text-white border border-amber-900/40'
                }`}
              >
                <span>🟡 Regular (50% a 74%)</span>
                <span className="text-[10px] bg-black/40 px-1.5 py-0.2 rounded-full">
                  {alunos.filter(a => a.statusAssiduidade === 'REGULAR').length}
                </span>
              </button>
              <button
                onClick={() => setFiltroAssiduidade('RISCO')}
                className={`px-3 py-1.5 rounded-lg font-bold transition whitespace-nowrap flex items-center gap-1.5 ${
                  filtroAssiduidade === 'RISCO'
                    ? 'bg-red-600 text-white'
                    : 'bg-[#1A1A1E] text-red-400 hover:text-white border border-red-900/40'
                }`}
              >
                <span>🔴 Em Risco (&lt; 50%)</span>
                <span className="text-[10px] bg-black/40 px-1.5 py-0.2 rounded-full">
                  {alunos.filter(a => a.statusAssiduidade === 'RISCO').length}
                </span>
              </button>
              <button
                onClick={() => setFiltroAssiduidade('DIARIA')}
                className={`px-3 py-1.5 rounded-lg font-bold transition whitespace-nowrap flex items-center gap-1.5 ${
                  filtroAssiduidade === 'DIARIA'
                    ? 'bg-cyan-600 text-white'
                    : 'bg-[#1A1A1E] text-cyan-400 hover:text-white border border-cyan-900/40'
                }`}
              >
                <span>⚡ Diárias & Passes</span>
                <span className="text-[10px] bg-black/40 px-1.5 py-0.2 rounded-full">
                  {alunos.filter(a => isDiariaOuConvenio(a.plano)).length}
                </span>
              </button>
            </div>

            <div className="overflow-x-auto rounded-lg border border-zinc-800">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-[#1A1A1E] text-zinc-400 uppercase text-[11px] tracking-wider border-b border-zinc-800">
                  <tr>
                    <th className="p-3 sm:p-4">Aluno</th>
                    <th className="p-3 sm:p-4">Plano</th>
                    <th className="p-3 sm:p-4">Prajied</th>
                    <th className="p-3 sm:p-4">Mensalidade</th>
                    <th className="p-3 sm:p-4">Frequência no Mês</th>
                    <th className="p-3 sm:p-4 text-right">Ações Rápidas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60">
                  {alunosFiltrados.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-zinc-500">
                        Nenhum aluno encontrado para os filtros selecionados.
                      </td>
                    </tr>
                  ) : (
                    alunosFiltrados.map(aluno => (
                      <tr key={aluno.id} className="hover:bg-zinc-800/30 transition">
                        <td className="p-3 sm:p-4 font-bold text-white">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span>{aluno.nome}</span>

                            {/* INDICAÇÃO DE ATIVO / INATIVO (2 A 3 SEMANAS SEM TREINAR) */}
                            {(aluno.statusAtividade === 'INATIVO' || (aluno.diasSemTreinar !== undefined && aluno.diasSemTreinar >= 14)) ? (
                              <span 
                                className="px-2 py-0.5 rounded text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1 shadow-sm"
                                title={`Aluno inativo há ${aluno.diasSemTreinar ?? 18} dias sem vir treinar (~${Math.floor((aluno.diasSemTreinar ?? 18) / 7)} semanas)`}
                              >
                                <span>⚠️ INATIVO</span>
                                <span className="text-[9px] text-amber-200/90 font-normal">
                                  ({aluno.diasSemTreinar ?? 18}d s/ vir)
                                </span>
                              </span>
                            ) : (
                              <span 
                                className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-950/60 text-emerald-400 border border-emerald-500/40 flex items-center gap-1"
                                title={aluno.diasSemTreinar !== undefined ? `Último treino há ${aluno.diasSemTreinar} dias` : 'Aluno ativo nos treinos'}
                              >
                                <span>🟢 ATIVO</span>
                                {aluno.diasSemTreinar !== undefined && aluno.diasSemTreinar <= 1 && (
                                  <span className="text-[8px] text-emerald-300 font-normal">
                                    ({aluno.diasSemTreinar === 0 ? 'hoje' : 'ontem'})
                                  </span>
                                )}
                              </span>
                            )}

                            {(aluno.modalidade === 'MMA' || aluno.plano?.toUpperCase().includes('MMA')) && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-amber-950 text-amber-300 border border-amber-500/40" title="Turma de MMA — Professores Felipe Borü & Marcos Marcelo (Ter e Qui às 21h)">
                                🔥 MMA
                              </span>
                            )}
                            {aluno.is_bolsista && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-purple-950 text-purple-300 border border-purple-500/40" title="Aluno Bolsista (Isento de mensalidades)">
                                🎓 BOLSISTA
                              </span>
                            )}
                            {aluno.statusAssiduidade === 'RISCO' && !isDiariaOuConvenio(aluno.plano) && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-red-950 text-red-400 border border-red-500/40" title="Aluno com frequência menor que 50%">
                                RISCO
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-zinc-500 font-normal mt-0.5">
                            {aluno.telefone || 'Sem telefone'} {aluno.cpf ? `• CPF: ${aluno.cpf}` : ''}
                            {aluno.diasSemTreinar !== undefined && (
                              <span className="text-zinc-400 ml-1.5">
                                • {aluno.diasSemTreinar === 0 ? 'Treinou hoje' : aluno.diasSemTreinar === 1 ? 'Treinou ontem' : `Último treino: há ${aluno.diasSemTreinar} dias`}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="p-3 sm:p-4 text-zinc-300 font-medium">
                          <select 
                            value={aluno.plano || '2x na semana'}
                            onChange={(e) => atualizarPlanoAluno(aluno.id, e.target.value)}
                            className="bg-[#1A1A1E] border border-zinc-700 text-white text-xs rounded-lg px-2 py-1 font-semibold focus:border-red-500 outline-none"
                          >
                            <option value="2x na semana">2x na semana (R$ 130)</option>
                            <option value="3x na semana">3x na semana (R$ 160)</option>
                            <option value="5x na semana">5x na semana (R$ 200)</option>
                            <option value="MMA (2x na semana)">🔥 MMA 2x/sem (R$ 250)</option>
                            <option value="Todos os Horários">Todos os Horários (R$ 280)</option>
                            <option value="Diária">Diária Avulsa (R$ 40/aula)</option>
                            <option value="Wellhub">Wellhub / Gympass</option>
                            <option value="TotalPass">TotalPass</option>
                          </select>
                        </td>
                        <td className="p-3 sm:p-4">
                          <select 
                            value={aluno.prajied || 'Branco'}
                            onChange={(e) => atualizarPrajied(aluno.id, e.target.value)}
                            className="bg-[#1A1A1E] border border-zinc-700 text-white text-xs rounded-lg px-2 py-1 font-semibold focus:border-red-500 outline-none"
                          >
                            <option value="Branco">Branco</option>
                            <option value="Branco e Vermelho">Branco e Vermelho</option>
                            <option value="Vermelho">Vermelho</option>
                            <option value="Vermelho e Azul">Vermelho e Azul</option>
                            <option value="Azul Claro">Azul Claro</option>
                            <option value="Azul Escuro">Azul Escuro</option>
                            <option value="Preto">Preto</option>
                          </select>
                        </td>
                        <td className="p-3 sm:p-4">
                          {aluno.is_bolsista ? (
                            <>
                              <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                                🎓 BOLSISTA
                              </span>
                              <span className="block text-[10px] text-zinc-400 mt-0.5 font-medium">
                                Isento • Acesso Liberado
                              </span>
                            </>
                          ) : isDiariaOuConvenio(aluno.plano) ? (
                            <>
                              <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
                                ⚡ Diária / Convênio
                              </span>
                              <span className="block text-[10px] text-zinc-400 mt-0.5 font-medium">
                                {aluno.plano?.toLowerCase().includes('wellhub') ? 'Check-in Wellhub' :
                                 aluno.plano?.toLowerCase().includes('totalpass') ? 'Check-in TotalPass' :
                                 'R$ 40 avulso p/ treino'}
                              </span>
                            </>
                          ) : (
                            <>
                              <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                                aluno.status === 'PAGO' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
                              }`}>
                                {aluno.status}
                              </span>
                              {aluno.diasVencimento !== null && (
                                <span className="block text-[10px] text-zinc-400 mt-0.5">
                                  {aluno.diasVencimento < 0 ? `Venceu há ${Math.abs(aluno.diasVencimento)}d` : `Vence em ${aluno.diasVencimento}d`}
                                </span>
                              )}
                            </>
                          )}
                        </td>
                        {/* FREQUÊNCIA & PORCENTAGEM DE PRESENÇA NO MÊS */}
                        <td className="p-3 sm:p-4">
                          {isDiariaOuConvenio(aluno.plano) ? (
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-black text-cyan-300">
                                  ⚡ {aluno.treinosSemana || 0} treino(s)
                                </span>
                                <span className="text-[10px] text-zinc-500 font-medium">esta semana</span>
                              </div>
                              <span className="block text-[10px] text-zinc-400 mt-0.5">
                                Total no mês: <strong className="text-zinc-200">{aluno.presencasMes || 0}</strong>
                              </span>
                            </div>
                          ) : (
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[11px] font-bold">
                                <span className={
                                  aluno.statusAssiduidade === 'RISCO' ? 'text-red-400' :
                                  aluno.statusAssiduidade === 'REGULAR' ? 'text-amber-400' : 'text-green-400'
                                }>
                                  {aluno.porcentagemPresenca ?? 100}%
                                </span>
                                <span className="text-[10px] text-zinc-400 font-normal">
                                  {aluno.presencasMes || 0} presenças
                                  {aluno.faltasMes > 0 && <span className="text-red-400 ml-1">({aluno.faltasMes} faltas)</span>}
                                </span>
                              </div>
                              <div className="w-28 sm:w-32 bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                                <div 
                                  className={`h-full rounded-full transition-all duration-300 ${
                                    aluno.statusAssiduidade === 'RISCO' ? 'bg-red-500' :
                                    aluno.statusAssiduidade === 'REGULAR' ? 'bg-amber-500' : 'bg-green-500'
                                  }`}
                                  style={{ width: `${Math.min(aluno.porcentagemPresenca ?? 100, 100)}%` }}
                                />
                              </div>
                            </div>
                          )}
                        </td>
                        <td className="p-3 sm:p-4 text-right">
                          <div className="flex items-center justify-end gap-1.5 flex-wrap">
                            <button 
                              onClick={() => setAluno360Id(aluno.id)}
                              className="px-2.5 py-1 rounded bg-red-600/20 text-red-300 hover:bg-red-600 hover:text-white border border-red-500/40 text-xs font-black transition flex items-center gap-1 shadow-sm"
                              title="Abrir Visão 360° do Aluno (Contratos, Finanças, XP, Points, Graduações)"
                            >
                              <span>🔍 Visão 360°</span>
                            </button>
                            <button 
                              onClick={() => abrirCalendarioAluno(aluno)}
                              className="px-2.5 py-1 rounded bg-blue-600/20 text-blue-400 hover:bg-blue-600 hover:text-white border border-blue-500/30 text-xs font-bold transition flex items-center gap-1"
                              title="Ver frequência e calendário detalhado"
                            >
                              <span>📅 Calendário</span>
                            </button>
                            <button 
                              onClick={() => handleRegistrarPagamento(aluno)}
                              className="px-2.5 py-1 rounded bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600 hover:text-white border border-emerald-500/30 text-xs font-bold transition"
                              title="Confirmar pagamento presencial (balcão) com escolha de data no Calendário"
                            >
                              💵 Pago (+30d)
                            </button>
                            <button
                              onClick={() => handleToggleBolsista(aluno)}
                              className={`px-2 py-1 rounded border text-[11px] font-bold transition ${
                                aluno.is_bolsista
                                  ? 'bg-purple-600 text-white border-purple-400'
                                  : 'bg-purple-950/30 text-purple-300 border-purple-500/30 hover:bg-purple-600 hover:text-white'
                              }`}
                              title="Alternar status de Aluno Bolsista (Isento de cobranças)"
                            >
                              🎓 {aluno.is_bolsista ? 'Bolsista ✓' : 'Bolsista'}
                            </button>
                            {/* SE FOR INATIVO (2 A 3 SEMANAS SEM TREINAR): BOTÃO AUTOMÁTICO DE CHAMAR DE VOLTA */}
                            {(aluno.statusAtividade === 'INATIVO' || (aluno.diasSemTreinar !== undefined && aluno.diasSemTreinar >= 14)) ? (
                              <button 
                                onClick={() => handleChamarDeVolta(aluno)}
                                className="px-2.5 py-1 rounded bg-amber-500/25 text-amber-300 hover:bg-amber-500 hover:text-black border border-amber-500/50 text-xs font-black transition flex items-center gap-1 shadow-sm shadow-amber-500/20 active:scale-95"
                                title="Enviar mensagem automática no WhatsApp chamando de volta para o tatame"
                              >
                                <span>🥊 Chamar de Volta</span>
                              </button>
                            ) : aluno.statusAssiduidade === 'RISCO' && !isDiariaOuConvenio(aluno.plano) ? (
                              <button 
                                onClick={() => handleMensagemAssiduidade(aluno)}
                                className="px-2.5 py-1 rounded bg-red-600/20 text-red-300 hover:bg-red-600 hover:text-white border border-red-500/40 text-xs font-bold transition flex items-center gap-1"
                                title="Enviar mensagem de incentivo e reengajamento via WhatsApp"
                              >
                                <span>⚠️ Resgatar</span>
                              </button>
                            ) : (
                              <button 
                                onClick={() => handleCobrar(aluno)}
                                className="px-2.5 py-1 rounded bg-zinc-800 text-zinc-300 hover:bg-zinc-700 text-xs font-bold transition"
                                title="Enviar lembrete via WhatsApp"
                              >
                                📲 WhatsApp
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* CONTEÚDO DA ABA: CALENDÁRIO DA ACADEMIA & FREQUÊNCIA GERAL */}
        {abaAtiva === 'calendario_geral' && (
          <div className="space-y-5">
            {/* SELETOR DE MODO DO CALENDÁRIO: GRADE INTERATIVA (SKETCH BORÜ) VS COLETIVO EM LOTE */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#141416] border border-zinc-800 rounded-xl p-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSubAbaCalendario('grade_aulas')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-black transition flex items-center gap-1.5 ${
                    subAbaCalendario === 'grade_aulas'
                      ? 'bg-red-600 text-white shadow-lg shadow-red-900/40'
                      : 'bg-[#1A1A1E] text-zinc-400 hover:text-white border border-zinc-800'
                  }`}
                >
                  <span>🥋 Grade de Aulas & Tatame (Horários, Cancelamentos e Presença)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSubAbaCalendario('coletivo_lote')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-black transition flex items-center gap-1.5 ${
                    subAbaCalendario === 'coletivo_lote'
                      ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-900/40'
                      : 'bg-[#1A1A1E] text-zinc-400 hover:text-white border border-zinc-800'
                  }`}
                >
                  <span>📊 Painel Coletivo & Lançamento em Lote</span>
                </button>
              </div>
              <span className="text-[11px] text-zinc-400 hidden sm:inline">
                {subAbaCalendario === 'grade_aulas'
                  ? 'Veja os horários diários, risque aulas canceladas e aprove check-ins'
                  : 'Visão agregada por dia e lançamento rápido em tabela'}
              </span>
            </div>

            {subAbaCalendario === 'grade_aulas' ? (
              <InteractiveCombatCalendar
                userRole={usuarioLogado?.cargo === 'ADMIN' ? 'ADMIN' : 'PROFESSOR'}
                usuarioLogado={usuarioLogado}
                onCheckinChanged={() => carregarDashboard()}
              />
            ) : (
              <div className="space-y-5">

            {/* CABEÇALHO DO CALENDÁRIO GERAL */}
            <div className="bg-[#141416] border border-zinc-800 rounded-xl p-4 sm:p-5 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg sm:text-xl font-black text-white flex items-center gap-2">
                    <span>📅 Calendário Geral da Academia</span>
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-red-500/20 text-red-400 border border-red-500/30">
                    Visão Coletiva
                  </span>
                </div>
                <p className="text-xs text-zinc-400 mt-1">
                  Acompanhe a assiduidade diária de todas as turmas, faltas coletivas e confirme presenças em lote.
                </p>
              </div>

              {/* SELETOR DE MÊS & AÇÃO RÁPIDA */}
              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex items-center bg-[#1A1A1E] border border-zinc-700 rounded-lg overflow-hidden">
                  <button 
                    onClick={() => mudarMesFrequenciaGeral(-1)}
                    className="px-3 py-2 text-zinc-400 hover:text-white hover:bg-zinc-800 font-bold text-xs transition"
                  >
                    ← Mês Anterior
                  </button>
                  <span className="px-3 py-2 text-white font-black text-xs border-x border-zinc-700">
                    {new Date(anoFrequenciaGeral, mesFrequenciaGeral - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }).toUpperCase()}
                  </span>
                  <button 
                    onClick={() => mudarMesFrequenciaGeral(1)}
                    className="px-3 py-2 text-zinc-400 hover:text-white hover:bg-zinc-800 font-bold text-xs transition"
                  >
                    Próximo Mês →
                  </button>
                </div>

                <button 
                  onClick={() => {
                    setModoLancarDia('LOTE');
                    setModalLancarDia(true);
                  }}
                  className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black transition flex items-center gap-1.5 shadow-md shadow-emerald-900/30"
                >
                  <span>📋 Abrir Tabela em Lote (+ Alunos)</span>
                </button>

                <button 
                  onClick={() => {
                    setModoLancarDia('INDIVIDUAL');
                    setModalLancarDia(true);
                  }}
                  className="px-3 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-red-900/30"
                >
                  <span>➕ Lançar Individual</span>
                </button>
              </div>
            </div>

            {/* BANNER DE RESUMO DO MÊS COLETIVO */}
            {frequenciaGeral?.resumo && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="bg-[#141416] border border-zinc-800 rounded-xl p-3.5">
                  <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Aulas Realizadas</p>
                  <p className="text-2xl font-black text-green-400 mt-0.5">{frequenciaGeral.resumo.totalPresentes}</p>
                  <span className="text-[10px] text-zinc-500">Presenças confirmadas</span>
                </div>
                <div className="bg-[#141416] border border-zinc-800 rounded-xl p-3.5">
                  <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Taxa de Assiduidade</p>
                  <p className="text-2xl font-black text-cyan-400 mt-0.5">{frequenciaGeral.resumo.taxaGeral}%</p>
                  <span className="text-[10px] text-zinc-500">Média geral do mês</span>
                </div>
                <div className="bg-[#141416] border border-zinc-800 rounded-xl p-3.5">
                  <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Faltas no Mês</p>
                  <p className="text-2xl font-black text-red-400 mt-0.5">{frequenciaGeral.resumo.totalFaltas}</p>
                  <span className="text-[10px] text-zinc-500">Ausências sem atestado</span>
                </div>
                <div className="bg-[#141416] border border-zinc-800 rounded-xl p-3.5">
                  <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Atestados Médicos</p>
                  <p className="text-2xl font-black text-blue-400 mt-0.5">{frequenciaGeral.resumo.totalDoenca}</p>
                  <span className="text-[10px] text-zinc-500">Doença / justificados</span>
                </div>
                <div className="bg-[#141416] border border-zinc-800 rounded-xl p-3.5 col-span-2 sm:col-span-1">
                  <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Dias com Treino</p>
                  <p className="text-2xl font-black text-amber-400 mt-0.5">{frequenciaGeral.resumo.diasComTreino}</p>
                  <span className="text-[10px] text-zinc-500">Dias ativos na academia</span>
                </div>
              </div>
            )}

            {/* GRID DO CALENDÁRIO COLETIVO + PAINEL DO DIA SELECIONADO */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* COLUNA ESQUERDA: GRADE MENSAL (2/3) */}
              <div className="lg:col-span-2 bg-[#141416] border border-zinc-800 rounded-xl p-4 sm:p-5 shadow-xl">
                <div className="flex justify-between items-center mb-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <span>Grade do Mês</span>
                    <span className="text-xs text-zinc-400 font-normal">
                      (Clique em qualquer dia para ver a lista de presença e lançar notas)
                    </span>
                  </h3>
                </div>

                {loadingFrequenciaGeral ? (
                  <div className="py-16 text-center text-zinc-400 text-sm">
                    Carregando frequência do mês...
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold text-zinc-400 uppercase tracking-wider mb-2">
                      <div className="text-red-400">Dom</div>
                      <div>Seg</div>
                      <div>Ter</div>
                      <div>Qua</div>
                      <div>Qui</div>
                      <div>Sex</div>
                      <div>Sáb</div>
                    </div>

                    <div className="grid grid-cols-7 gap-1.5">
                      {Array.from({ length: new Date(anoFrequenciaGeral, mesFrequenciaGeral - 1, 1).getDay() }).map((_, i) => (
                        <div key={`emp-g-${i}`} className="min-h-[75px] rounded-lg bg-zinc-900/30 border border-zinc-900"></div>
                      ))}

                      {Array.from({ length: new Date(anoFrequenciaGeral, mesFrequenciaGeral, 0).getDate() }).map((_, i) => {
                        const dia = i + 1;
                        const dataIso = `${anoFrequenciaGeral}-${String(mesFrequenciaGeral).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
                        const diaInfo = frequenciaGeral?.mapaDias?.[dataIso];
                        const hojeIso = new Date().toISOString().split('T')[0];
                        const ehHoje = dataIso === hojeIso;
                        const estaSelecionado = diaSelecionadoGeral === dataIso;

                        return (
                          <div
                            key={`dia-g-${dia}`}
                            onClick={() => setDiaSelecionadoGeral(dataIso)}
                            className={`min-h-[86px] p-2 rounded-lg border text-left flex flex-col justify-between transition group relative cursor-pointer ${
                              estaSelecionado
                                ? 'bg-red-950/40 border-red-500 shadow-md shadow-red-950/50 ring-1 ring-red-500'
                                : diaInfo?.total && diaInfo.total > 0
                                  ? 'bg-[#1A1A1E] border-zinc-700/80 hover:border-zinc-500'
                                  : 'bg-[#141416] border-zinc-800/80 hover:border-zinc-700 text-zinc-600'
                            }`}
                          >
                            <div className="flex items-center justify-between w-full gap-1">
                              <span className={`text-xs font-black ${
                                estaSelecionado ? 'text-white' : ehHoje ? 'text-red-400' : 'text-zinc-300'
                              }`}>
                                {dia}
                              </span>
                              <div className="flex items-center gap-1">
                                {ehHoje && (
                                  <span className="text-[8px] font-black bg-red-600 text-white px-1 py-0.2 rounded">
                                    Hoje
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setDiaSelecionadoGeral(dataIso);
                                    setModoLancarDia('LOTE');
                                    setModalLancarDia(true);
                                  }}
                                  title={`Abrir tabela completa para adicionar alunos em ${dia}/${mesFrequenciaGeral}`}
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-black transition flex items-center gap-0.5 ${
                                    estaSelecionado
                                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow'
                                      : 'bg-zinc-800/90 hover:bg-emerald-600 text-zinc-300 hover:text-white opacity-85 group-hover:opacity-100'
                                  }`}
                                >
                                  <span>+Tabela</span>
                                </button>
                              </div>
                            </div>

                            {diaInfo?.total && diaInfo.total > 0 ? (
                              <div className="space-y-1 w-full mt-1">
                                <div className="flex items-center justify-between text-[10px] font-bold">
                                  <span className="text-green-400">✓ {diaInfo.presentes}</span>
                                  {diaInfo.faltas > 0 && <span className="text-red-400">✗ {diaInfo.faltas}</span>}
                                  {diaInfo.doenca > 0 && <span className="text-blue-400">🩺 {diaInfo.doenca}</span>}
                                </div>
                                <div className="flex items-center justify-between text-[9px] text-zinc-400">
                                  <span>{diaInfo.taxaPresenca}% freq.</span>
                                </div>
                              </div>
                            ) : (
                              <div className="text-[10px] text-zinc-600 italic mt-auto">
                                Sem registros
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>

              {/* COLUNA DIREITA: ROSTER DO DIA SELECIONADO (1/3) */}
              <div className="bg-[#141416] border border-zinc-800 rounded-xl p-4 sm:p-5 shadow-xl flex flex-col">
                <div className="border-b border-zinc-800 pb-3 mb-4 flex justify-between items-start gap-2">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-red-500 block">Chamada do Dia</span>
                    <h3 className="text-base font-black text-white">
                      {new Date(diaSelecionadoGeral + 'T12:00:00').toLocaleDateString('pt-BR', {
                        weekday: 'long',
                        day: '2-digit',
                        month: 'long'
                      })}
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button 
                      onClick={() => {
                        setModoLancarDia('LOTE');
                        setModalLancarDia(true);
                      }}
                      className="px-2.5 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black transition flex items-center gap-1 shadow-sm"
                      title="Abrir tabela completa para adicionar vários alunos presentes de uma vez"
                    >
                      <span>📋 Tabela em Lote</span>
                    </button>
                    <button 
                      onClick={() => {
                        setModoLancarDia('INDIVIDUAL');
                        setModalLancarDia(true);
                      }}
                      className="px-2.5 py-1.5 rounded bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold transition flex items-center gap-1 shadow-sm"
                    >
                      <span>➕ Lançar Aluno</span>
                    </button>
                  </div>
                </div>

                {/* RESUMO DO DIA */}
                {frequenciaGeral?.mapaDias?.[diaSelecionadoGeral] ? (
                  <div className="space-y-3 flex-1 flex flex-col">
                    <div className="bg-[#1A1A1E] border border-zinc-800 rounded-lg p-2.5 flex items-center justify-between text-xs">
                      <div>
                        <span className="text-zinc-400 block text-[10px]">Total de Treinos</span>
                        <strong className="text-white text-base">
                          {frequenciaGeral.mapaDias[diaSelecionadoGeral].total}
                        </strong>
                      </div>
                      <div className="text-right">
                        <span className="text-zinc-400 block text-[10px]">Presença do Dia</span>
                        <strong className="text-green-400 text-base">
                          {frequenciaGeral.mapaDias[diaSelecionadoGeral].taxaPresenca}%
                        </strong>
                      </div>
                    </div>

                    <div className="relative">
                      <input
                        type="text"
                        value={buscaAlunoDiaGeral}
                        onChange={(e) => setBuscaAlunoDiaGeral(e.target.value)}
                        placeholder="🔍 Filtrar aluno neste dia por nome..."
                        className="w-full bg-[#1A1A1E] border border-zinc-800 focus:border-red-500 rounded-lg pl-3 pr-8 py-1.5 text-xs text-white placeholder-zinc-500 outline-none"
                      />
                      {buscaAlunoDiaGeral && (
                        <button
                          type="button"
                          onClick={() => setBuscaAlunoDiaGeral('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white text-xs"
                        >
                          ✕
                        </button>
                      )}
                    </div>

                    <div className="flex-1 overflow-y-auto max-h-[420px] space-y-2 pr-1 boru-scrollbar">
                      {frequenciaGeral.mapaDias[diaSelecionadoGeral].alunos
                        .filter((item: any) => {
                          if (!buscaAlunoDiaGeral.trim()) return true;
                          const t = buscaAlunoDiaGeral.trim().toLowerCase();
                          return (
                            (item.nome && item.nome.toLowerCase().includes(t)) ||
                            (item.plano && item.plano.toLowerCase().includes(t))
                          );
                        })
                        .map((item: any) => (
                        <div 
                          key={item.id}
                          className="bg-[#1A1A1E] border border-zinc-800 hover:border-zinc-700 rounded-lg p-3 transition"
                        >
                          <div className="flex items-start justify-between gap-2 mb-1.5">
                            <div>
                              <h4 className="text-xs font-bold text-white">{item.nome}</h4>
                              <p className="text-[10px] text-zinc-400">{item.plano} • Prajied {item.prajied}</p>
                            </div>
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              item.status === 'PRESENTE' ? 'bg-green-500/20 text-green-400 border border-green-500/30' :
                              item.status === 'DOENCA' ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' :
                              item.status === 'FALTA' || item.status === 'AUSENTE' ? 'bg-red-500/20 text-red-400 border border-red-500/30' :
                              'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                            }`}>
                              {item.status}
                            </span>
                          </div>

                          {item.justificativa && (
                            <p className="text-[10px] text-zinc-400 italic mb-2 bg-black/40 p-1.5 rounded">
                              Motivo: {item.justificativa}
                            </p>
                          )}

                          {/* BOTÕES DE AÇÃO RÁPIDA NO ROSTER */}
                          <div className="flex items-center justify-between pt-2 border-t border-zinc-800/80 gap-1">
                            <div className="flex gap-1">
                              <button
                                onClick={() => handleAlterarStatusPresenca(item.id, 'PRESENTE')}
                                className="px-2 py-0.5 rounded bg-green-950 text-green-300 hover:bg-green-800 text-[10px] font-bold border border-green-700/40"
                                title="Marcar como presente"
                              >
                                ✓ Presente
                              </button>
                              <button
                                onClick={() => handleAlterarStatusPresenca(item.id, 'DOENCA')}
                                className="px-2 py-0.5 rounded bg-blue-950 text-blue-300 hover:bg-blue-800 text-[10px] font-bold border border-blue-700/40"
                                title="Falta por doença / atestado"
                              >
                                🩺 Doença
                              </button>
                              <button
                                onClick={() => handleAlterarStatusPresenca(item.id, 'FALTA')}
                                className="px-2 py-0.5 rounded bg-red-950 text-red-300 hover:bg-red-800 text-[10px] font-bold border border-red-700/40"
                                title="Marcar falta"
                              >
                                ✗ Falta
                              </button>
                            </div>

                            {item.telefone && (
                              <button
                                onClick={() => window.open(formatarWhatsUrl(item.telefone, `Olá ${item.nome}, equipe CT BORÜ entrando em contato sobre o treino do dia ${diaSelecionadoGeral}.`), '_blank')}
                                className="p-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[10px]"
                                title="Enviar WhatsApp"
                              >
                                📲
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-zinc-500">
                    <span className="text-3xl mb-2">🥋</span>
                    <p className="text-xs font-semibold text-zinc-400">Nenhum treino registrado neste dia.</p>
                    <p className="text-[11px] text-zinc-500 mt-1 max-w-xs">
                      Clique no botão abaixo para adicionar a presença de um aluno ou registrar check-ins.
                    </p>
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                      <button
                        onClick={() => {
                          setModoLancarDia('LOTE');
                          setModalLancarDia(true);
                        }}
                        className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black transition shadow-md shadow-emerald-900/30"
                      >
                        📋 Abrir Tabela de Alunos (Em Lote)
                      </button>
                      <button
                        onClick={() => {
                          setModoLancarDia('INDIVIDUAL');
                          setModalLancarDia(true);
                        }}
                        className="px-3 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition"
                      >
                        ➕ Lançar 1 Aluno
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          
              </div>
            )}
          </div>
        )}

        {/* CONTEÚDO DA ABA: CHAMADA RÁPIDA & PRESENÇAS EM LOTE */}
        {abaAtiva === 'presencas' && (
          <div className="space-y-4">
            <FirstCheckinIdentificationBanner
              presencas={presencas}
              alunos={alunos}
              filtroPerfil={filtroPerfilCheckin}
              onChangeFiltroPerfil={setFiltroPerfilCheckin}
            />

          <div className="bg-[#141416] border border-zinc-800 rounded-xl overflow-hidden shadow-xl space-y-4 p-4 sm:p-5">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                  <span>📋 Chamada Rápida dos Treinos</span>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300">
                    {presencasFiltradas.length} registros
                  </span>
                </h2>
                <p className="text-xs text-zinc-400">
                  Valide os check-ins individuais ou confirme toda a turma em 1 clique.
                </p>
              </div>

              {/* BOTÃO MÁGICO DE 1 CLIQUE: CONFIRMAR TODOS AGENDADOS */}
              <div className="flex items-center gap-2 flex-wrap w-full md:w-auto">
                <button
                  onClick={handleMarcarTodosAgendados}
                  disabled={loteLoading}
                  className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black transition flex items-center gap-1.5 shadow-md shadow-emerald-900/30 uppercase tracking-wider"
                >
                  <span>⚡ Confirmar Todos Agendados (1 Clique)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAbaAtiva('gamificacao')}
                  className="px-3.5 py-2 rounded-lg bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-black border border-amber-500/40 text-xs font-black transition flex items-center gap-1.5 uppercase tracking-wider"
                >
                  <span>🏅 Check-in Especial / Trilha Nak Muay</span>
                </button>
              </div>
            </div>

            {/* FILTROS DE STATUS E AÇÕES EM LOTE SELECIONADOS */}
            <div className="flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-3 pt-1 border-t border-zinc-800/80">
              <div className="relative flex-1 max-w-sm">
                <input
                  type="text"
                  value={buscaPresenca}
                  onChange={(e) => setBuscaPresenca(e.target.value)}
                  placeholder="🔍 Buscar aluno por nome na chamada..."
                  className="w-full bg-[#1A1A1E] border border-zinc-700 focus:border-red-500 rounded-lg pl-3 pr-8 py-1.5 text-xs text-white placeholder-zinc-500 outline-none"
                />
                {buscaPresenca && (
                  <button
                    type="button"
                    onClick={() => setBuscaPresenca('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white text-xs"
                  >
                    ✕
                  </button>
                )}
              </div>

              <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none text-xs">
                {['TODOS', 'AGENDADO', 'PRESENTE', 'DOENCA', 'FALTA'].map(st => (
                  <button
                    key={st}
                    onClick={() => setFiltroChamada(st as any)}
                    className={`px-3 py-1 rounded-lg font-bold transition whitespace-nowrap ${
                      filtroChamada === st
                        ? 'bg-red-600 text-white'
                        : 'bg-[#1A1A1E] text-zinc-400 hover:text-white border border-zinc-800'
                    }`}
                  >
                    {st === 'TODOS' ? `Todos (${presencas.length})` :
                     st === 'AGENDADO' ? `⏳ Agendados (${presencas.filter(p => p.status === 'AGENDADO').length})` :
                     st === 'PRESENTE' ? `✓ Presentes (${presencas.filter(p => p.status === 'PRESENTE').length})` :
                     st === 'DOENCA' ? `🩺 Doença (${presencas.filter(p => p.status === 'DOENCA').length})` :
                     `✗ Faltas (${presencas.filter(p => p.status === 'FALTA' || p.status === 'AUSENTE').length})`}
                  </button>
                ))}
              </div>

              {/* BARRA DE AÇÃO EM LOTE SE TIVER ITENS MARCADOS */}
              {selecionadosLote.length > 0 && (
                <div className="flex items-center gap-2 bg-zinc-800/80 px-3 py-1.5 rounded-lg border border-zinc-700 text-xs">
                  <span className="text-zinc-300 font-bold">{selecionadosLote.length} selecionado(s):</span>
                  <button
                    onClick={() => handleMarcarLoteStatus('PRESENTE')}
                    disabled={loteLoading}
                    className="px-2 py-0.5 rounded bg-green-600 hover:bg-green-700 text-white font-bold"
                  >
                    ✓ Presente
                  </button>
                  <button
                    onClick={() => handleMarcarLoteStatus('DOENCA')}
                    disabled={loteLoading}
                    className="px-2 py-0.5 rounded bg-blue-600 hover:bg-blue-700 text-white font-bold"
                  >
                    🩺 Doença
                  </button>
                  <button
                    onClick={() => handleMarcarLoteStatus('FALTA')}
                    disabled={loteLoading}
                    className="px-2 py-0.5 rounded bg-red-600 hover:bg-red-700 text-white font-bold"
                  >
                    ✗ Falta
                  </button>
                </div>
              )}
            </div>

            <div className="overflow-x-auto rounded-lg border border-zinc-800">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-[#1A1A1E] text-zinc-400 uppercase text-[11px] tracking-wider border-b border-zinc-800">
                  <tr>
                    <th className="p-3 w-10 text-center">
                      <input
                        type="checkbox"
                        checked={selecionadosLote.length > 0 && selecionadosLote.length === presencasFiltradas.length}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelecionadosLote(presencasFiltradas.map(p => p.id));
                          } else {
                            setSelecionadosLote([]);
                          }
                        }}
                        className="rounded bg-zinc-800 border-zinc-700 text-red-600"
                      />
                    </th>
                    <th className="p-3 sm:p-4">Aluno</th>
                    <th className="p-3 sm:p-4">Aula / Data</th>
                    <th className="p-3 sm:p-4">Status Atual</th>
                    <th className="p-3 sm:p-4 text-right">Lançar Chamada</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60">
                  {presencasFiltradas.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-zinc-500">
                        Nenhuma presença encontrada para este filtro.
                      </td>
                    </tr>
                  ) : (
                    presencasFiltradas.map(p => {
                      const estaMarcado = selecionadosLote.includes(p.id);
                      return (
                        <tr key={p.id} className={`hover:bg-zinc-800/30 transition ${estaMarcado ? 'bg-red-950/20' : ''}`}>
                          <td className="p-3 text-center">
                            <input
                              type="checkbox"
                              checked={estaMarcado}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelecionadosLote(prev => [...prev, p.id]);
                                } else {
                                  setSelecionadosLote(prev => prev.filter(id => id !== p.id));
                                }
                              }}
                              className="rounded bg-zinc-800 border-zinc-700 text-red-600"
                            />
                          </td>
                          <td className="p-3 sm:p-4 font-bold text-white">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span>{p.aluno?.nome}</span>
                              {p.matricula && (
                                <span className="text-[10px] font-mono text-zinc-400">({p.matricula})</span>
                              )}
                              {Boolean(
                                p.isPrimeiroCheckin ||
                                  p.tagPerfilAcesso === 'Fez seu primeiro check-in' ||
                                  p.numeroAcesso === 1
                              ) ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-400 text-black border border-amber-300 shadow-sm">
                                  🌟 Fez seu primeiro check-in
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-zinc-800 text-emerald-300 border border-emerald-500/30">
                                  🔄 Check-in recorrente
                                  {p.numeroAcesso || p.totalAcessosAluno
                                    ? ` • ${p.numeroAcesso || p.totalAcessosAluno}º acesso`
                                    : ''}
                                </span>
                              )}
                            </div>
                            <span className="block text-[11px] text-zinc-400 font-normal mt-0.5">
                              {p.aluno?.plano} • Prajied {p.aluno?.prajied || 'Branco'}
                              {typeof p.checkinsAnterioresCount === 'number'
                                ? ` • Histórico anterior: ${p.checkinsAnterioresCount} acesso(s)`
                                : ''}
                            </span>
                            {Boolean(
                              p.isPrimeiroCheckin ||
                                p.tagPerfilAcesso === 'Fez seu primeiro check-in' ||
                                p.numeroAcesso === 1
                            ) && (
                              <span className="block text-[10px] font-bold text-amber-300 mt-0.5">
                                🤝 Estreante na unidade: acolhimento inicial, apresentação do espaço e acompanhamento
                              </span>
                            )}
                          </td>
                          <td className="p-3 sm:p-4 text-zinc-300">
                            {p.evento?.titulo || 'Treino de Muay Thai'}
                            <span className="block text-[11px] text-zinc-500">
                              {new Date(p.data).toLocaleDateString('pt-BR')} às {new Date(p.data).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </td>
                          <td className="p-3 sm:p-4">
                            <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                              p.status === 'PRESENTE' ? 'bg-green-500/20 text-green-400 border border-green-500/30' :
                              p.status === 'DOENCA' ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' :
                              p.status === 'JUSTIFICADO' ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30' :
                              p.status === 'FALTA' || p.status === 'AUSENTE' ? 'bg-red-500/20 text-red-400 border border-red-500/30' :
                              'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                            }`}>
                              {p.status}
                            </span>
                            {p.justificativa && (
                              <span className="block text-[10px] text-zinc-400 mt-1 italic">
                                Motivo: {p.justificativa}
                              </span>
                            )}
                          </td>
                          <td className="p-3 sm:p-4 text-right">
                            <div className="flex items-center justify-end gap-1.5 flex-wrap">
                              <button 
                                onClick={() => handleAlterarStatusPresenca(p.id, 'PRESENTE')}
                                className="px-2 py-1 rounded bg-green-600/20 text-green-400 hover:bg-green-600 hover:text-white border border-green-500/30 text-xs font-bold transition"
                              >
                                ✓ Presente
                              </button>
                              <button 
                                onClick={() => handleAlterarStatusPresenca(p.id, 'DOENCA')}
                                className="px-2 py-1 rounded bg-blue-600/20 text-blue-400 hover:bg-blue-600 hover:text-white border border-blue-500/30 text-xs font-bold transition"
                                title="Registrar falta por motivo de doença / atestado"
                              >
                                🩺 Doença
                              </button>
                              <button 
                                onClick={() => handleAlterarStatusPresenca(p.id, 'FALTA')}
                                className="px-2 py-1 rounded bg-red-600/20 text-red-400 hover:bg-red-600 hover:text-white border border-red-500/30 text-xs font-bold transition"
                              >
                                ✗ Falta
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
          </div>
        )}

        {/* CONTEÚDO DA ABA: GESTÃO DE GAMIFICAÇÃO & APROVAÇÃO RÁPIDA (TRILHA DO NAK MUAY) */}
        {abaAtiva === 'gamificacao' && !isAtendente && (
          <AdminGamificationTab
            cargoUsuario={usuarioLogado?.cargo || 'ADMIN'}
            professorId={usuarioLogado?.id}
            alunosLista={alunos}
            isCombatHub={false}
            
            onRefreshDashboard={carregarDashboard}
          />
        )}

        {/* CONTEÚDO DA ABA: MURAL DE AVISOS */}
        {abaAtiva === 'avisos' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center flex-wrap gap-2">
              <div>
                <h2 className="text-xl font-bold text-white">Mural de Avisos da Academia</h2>
                <p className="text-xs text-zinc-400">Publicações e recados oficiais vistos por todos os alunos no portal.</p>
              </div>
              <div className="flex items-center gap-2">
                <button 
                  onClick={() => {
                    carregarFotosGaleria();
                    setShowModalGaleria(true);
                  }}
                  className="px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 hover:border-amber-500/60 text-amber-400 text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-black/40"
                  title="Gerenciar e adicionar fotos da galeria da página inicial"
                >
                  <span>🖼️ Configurações da Galeria</span>
                </button>
                <button 
                  onClick={() => setShowModalAviso(true)}
                  className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-red-900/30"
                >
                  <span>➕ Publicar Novo Aviso</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {avisos.map(aviso => (
                <NoticeCard
                  key={aviso.id}
                  aviso={aviso}
                  variant="admin"
                  onDelete={removerAviso}
                />
              ))}
            </div>
          </div>
        )}

        {/* CONTEÚDO DA ABA: LOJA & MERCADO (BETA) */}
        {abaAtiva === 'loja' && !isAtendente && (
          <div className="space-y-4">
            <div className="flex justify-between items-center flex-wrap gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-bold text-white">Mercado & Loja Borü</h2>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30">
                    VERSÃO BETA
                  </span>
                </div>
                <p className="text-xs text-zinc-400">Controle de estoque dos itens físicos vendidos presencialmente na recepção.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {usuarioLogado?.cargo === 'ADMIN' && (
                  <button
                    onClick={() => setAbaAtiva('financeiro_gestao')}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-emerald-900/30"
                  >
                    <span>🛍️ Registrar Venda no Caixa (PDV)</span>
                  </button>
                )}
                <button 
                  onClick={() => {
                    setProdutoEditandoId(null);
                    setNovoProduto({ nome: '', categoria: 'PROTETOR_BUCAL', preco: '', estoque: '10', descricao: '', imagemUrl: '' });
                    setShowModalProduto(true);
                  }}
                  className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-red-900/30"
                >
                  <span>➕ Adicionar Produto</span>
                </button>
              </div>
            </div>

            {/* Categorias */}
            <div className="flex gap-2 overflow-x-auto pb-2 boru-scrollbar">
              {['TODOS', 'PROTETOR_BUCAL', 'LUVAS', 'CANELEIRAS', 'BANDAGENS', 'ALIMENTOS'].map(cat => (
                <button
                  key={cat}
                  onClick={() => setCategoriaFiltroLoja(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                    categoriaFiltroLoja === cat ? 'bg-red-600 text-white' : 'bg-[#141416] text-zinc-400 hover:text-white border border-zinc-800'
                  }`}
                >
                  {cat === 'TODOS' ? 'Todos os Produtos' :
                   cat === 'PROTETOR_BUCAL' ? 'Protetor Bucal' :
                   cat === 'LUVAS' ? 'Luvas' :
                   cat === 'CANELEIRAS' ? 'Caneleiras' :
                   cat === 'BANDAGENS' ? 'Bandagens' : 'Alimentos & Bebidas'}
                </button>
              ))}
            </div>

            {/* Grid de produtos */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {produtos
                .filter(p => categoriaFiltroLoja === 'TODOS' || p.categoria === categoriaFiltroLoja)
                .map(prod => (
                  <div key={prod.id} className="bg-[#141416] border border-zinc-800 rounded-xl overflow-hidden flex flex-col justify-between hover:border-zinc-700 transition group">
                    <div className="h-44 bg-zinc-900 relative overflow-hidden">
                      <img 
                        src={prod.imagemUrl || 'https://images.unsplash.com/photo-1549719386-74dfcbf7dbed?w=500&q=80'} 
                        alt={prod.nome} 
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-300" 
                      />
                      <span className="absolute top-2 right-2 px-2 py-0.5 rounded text-[10px] font-bold bg-black/80 text-white border border-zinc-700">
                        Estoque: {prod.estoque}
                      </span>
                      <button
                        type="button"
                        onClick={() => abrirEditarProduto(prod)}
                        className="absolute bottom-2 right-2 px-2.5 py-1 rounded-lg text-[10px] font-bold bg-black/85 hover:bg-red-600 text-white border border-zinc-700 hover:border-red-500 transition flex items-center gap-1 shadow"
                      >
                        <span>📷 Trocar Foto / Editar</span>
                      </button>
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-red-500">
                          {prod.categoria.replace('_', ' ')}
                        </span>
                        <h4 className="text-sm font-bold text-white mt-1 leading-snug">{prod.nome}</h4>
                        {prod.descricao && (
                          <p className="text-xs text-zinc-400 mt-1 line-clamp-2">{prod.descricao}</p>
                        )}
                      </div>

                      <div className="mt-4 pt-3 border-t border-zinc-800 flex justify-between items-center">
                        <span className="text-base font-black text-white">
                          R$ {prod.preco.toFixed(2).replace('.', ',')}
                        </span>
                        <div className="flex items-center gap-2">
                          <button 
                            type="button"
                            onClick={() => abrirEditarProduto(prod)}
                            className="text-xs text-amber-400 hover:text-amber-300 transition font-semibold"
                          >
                            Editar
                          </button>
                          <button 
                            onClick={() => removerProduto(prod.id)}
                            className="text-xs text-red-500 hover:text-red-400 transition font-semibold"
                          >
                            Remover
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* CONTEÚDO DA ABA: PROFESSORES & EQUIPE (ADMIN) */}
        {abaAtiva === 'professores' && usuarioLogado?.cargo === 'ADMIN' && (
          <div className="bg-[#141416] border border-zinc-800 rounded-xl overflow-hidden shadow-xl">
            <div className="p-4 border-b border-zinc-800 flex justify-between items-center flex-wrap gap-2">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-white">Professores e Membros da Equipe</h2>
                <p className="text-xs text-zinc-400">Gestão completa de instrutores, modalidades marciais, graduações e tempo de aula/docência.</p>
              </div>
              <button 
                onClick={() => setShowModalProf(true)}
                className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-amber-900/30"
              >
                <span>➕ Cadastrar Professor</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-[#1A1A1E] text-zinc-400 uppercase text-[11px] tracking-wider border-b border-zinc-800">
                  <tr>
                    <th className="p-3 sm:p-4">Professor / Contato</th>
                    <th className="p-3 sm:p-4">Modalidade</th>
                    <th className="p-3 sm:p-4">Graduação / Prática</th>
                    <th className="p-3 sm:p-4">Tempo de Aulas (Docência)</th>
                    <th className="p-3 sm:p-4">Grade & Duração de Aula</th>
                    <th className="p-3 sm:p-4">Cargo</th>
                    <th className="p-3 sm:p-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60">
                  {professores.map(prof => (
                    <tr key={prof.id} className="hover:bg-zinc-800/30 transition">
                      <td className="p-3 sm:p-4 font-bold text-white">
                        <div className="flex items-center gap-2">
                          {prof.fotoPerfilUrl ? (
                            <img src={prof.fotoPerfilUrl} alt={prof.nome} className="w-9 h-9 rounded-full object-cover border border-amber-500/60 shrink-0" />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center font-black text-xs text-amber-400">
                              {prof.nome.charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <span className="text-white font-bold">{prof.nome}</span>
                            <span className="block text-[11px] text-amber-400 font-bold">
                              CPF Login: {prof.cpf || 'Não cadastrado'}
                            </span>
                            <span className="block text-[10px] text-zinc-500 font-normal">
                              {prof.telefone || 'Sem telefone'} • {prof.email}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="p-3 sm:p-4">
                        <span className={`px-2.5 py-1 rounded-md text-xs font-bold uppercase border ${
                          prof.is_dev || prof.modalidade?.includes('DEV') ? 'bg-purple-950/40 text-purple-300 border-purple-500/50 shadow-sm shadow-purple-950/50' :
                          prof.modalidade?.toLowerCase().includes('administra') ? 'bg-rose-950/40 text-rose-300 border-rose-800/50' :
                          prof.modalidade === 'Jiu-Jitsu' ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30' :
                          prof.modalidade === 'Boxe' ? 'bg-orange-500/10 text-orange-400 border-orange-500/30' :
                          prof.modalidade === 'MMA' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' :
                          prof.modalidade === 'Taekwondo' ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30' :
                          'bg-red-500/10 text-red-400 border-red-500/30'
                        }`}>
                          {prof.is_dev || prof.modalidade?.includes('DEV') ? '💻 [DEV-SYSTEM]' : (prof.modalidade || 'Muay Thai')}
                        </span>
                      </td>
                      <td className="p-3 sm:p-4 text-zinc-200">
                        <div className="font-semibold text-xs text-white">
                          {prof.graduacao || prof.prajied || (prof.is_dev ? 'Desenvolvedor do Sistema [DEV-SYSTEM]' : 'Sem faixa')}
                        </div>
                        {prof.tempoPratica && (
                          <div className="text-[11px] text-zinc-400 mt-0.5">
                            {prof.is_dev ? `💻 ${prof.tempoPratica}` : `🥋 Treino: ${prof.tempoPratica}`}
                          </div>
                        )}
                      </td>
                      <td className="p-3 sm:p-4">
                        <div className="text-xs font-bold text-amber-300">
                          {prof.tempoDocencia || (prof.is_dev ? 'Engenharia & Arquitetura de Software' : 'Tempo de docência não informado')}
                        </div>
                        {prof.cargaHorariaSemanal && (
                          <div className="text-[11px] text-zinc-400 mt-0.5">
                            ⏱️ {prof.cargaHorariaSemanal}
                          </div>
                        )}
                      </td>
                      <td className="p-3 sm:p-4">
                        <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 text-xs font-medium border border-zinc-700/80">
                          <span>⏱️ {prof.is_dev ? 'Disponibilidade Dev' : (prof.tempoAula || '60 min')}</span>
                        </div>
                        {prof.horariosAula && (
                          <div className="text-[11px] text-zinc-400 mt-1 max-w-[200px] leading-tight line-clamp-2" title={prof.horariosAula}>
                            📅 {prof.horariosAula}
                          </div>
                        )}
                      </td>
                      <td className="p-3 sm:p-4">
                        {prof.is_dev || prof.email === 'brgadmin@boru.com' ? (
                          <span className="px-2 py-0.5 rounded text-[11px] font-black bg-purple-500/20 text-purple-300 border border-purple-500/40 flex items-center gap-1 w-fit shadow-sm">
                            💻 DEV-SYSTEM
                          </span>
                        ) : prof.cargo === 'ADMIN' ? (
                          <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30">
                            ADMIN
                          </span>
                        ) : prof.cargo === 'ATENDENTE' ? (
                          <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                            🎧 ATENDENTE
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-blue-500/20 text-blue-400 border border-blue-500/30">
                            PROFESSOR
                          </span>
                        )}
                      </td>
                      <td className="p-3 sm:p-4 text-right">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          <button
                            onClick={() => handleRedefinirSenhaProfessor(prof)}
                            className="px-2.5 py-1 rounded bg-amber-950/40 hover:bg-amber-900/60 text-amber-300 text-xs font-semibold transition border border-amber-800/40 flex items-center gap-1"
                            title="Redefinir Senha do Professor"
                          >
                            <span>🔑</span> Trocar Senha
                          </button>
                          <button
                            onClick={() => abrirModalEdicaoProf(prof)}
                            className="px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold transition border border-zinc-700 flex items-center gap-1"
                            title="Editar Dados do Professor"
                          >
                            <span>✏️</span> Editar
                          </button>
                          {prof.id !== usuarioLogado?.id && (
                            <button 
                              onClick={() => removerProfessor(prof.id, prof.nome)}
                              className="px-2.5 py-1 rounded bg-red-950/40 hover:bg-red-900/60 text-red-400 text-xs font-semibold transition border border-red-800/40"
                              title="Excluir Professor"
                            >
                              Excluir
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* CONTEÚDO DA ABA: LEADS & AGENDAMENTOS EXPERIMENTAIS */}
        {abaAtiva === 'agendamentos' && (
          <div className="bg-[#141416] border border-zinc-800 rounded-xl overflow-hidden shadow-xl p-4 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 border-b border-zinc-800 pb-3">
              <div className="flex gap-2">
                <button 
                  onClick={() => setSubAbaExperimental('pendentes')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                    subAbaExperimental === 'pendentes' ? 'bg-red-600 text-white' : 'bg-[#1A1A1E] text-zinc-400'
                  }`}
                >
                  Aulas Agendadas ({agendamentos.pendentes?.length || 0})
                </button>
                <button 
                  onClick={() => setSubAbaExperimental('posAula')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                    subAbaExperimental === 'posAula' ? 'bg-red-600 text-white' : 'bg-[#1A1A1E] text-zinc-400'
                  }`}
                >
                  Pós-Aula / Fechar Contrato ({agendamentos.posAula?.length || 0})
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-64">
                  <input
                    type="text"
                    value={buscaAgendamento}
                    onChange={(e) => setBuscaAgendamento(e.target.value)}
                    placeholder="🔍 Buscar por nome ou telefone..."
                    className="w-full bg-[#1A1A1E] border border-zinc-700 focus:border-red-500 rounded-lg pl-3 pr-8 py-1.5 text-xs text-white placeholder-zinc-500 outline-none"
                  />
                  {buscaAgendamento && (
                    <button
                      type="button"
                      onClick={() => setBuscaAgendamento('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white text-xs"
                    >
                      ✕
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    exportLeadsAnalyticsXlsx({
                      agendamentos,
                      buscaFiltro: buscaAgendamento,
                      emitidoPor: usuarioLogado?.nome || 'Administração CT Borü',
                    })
                  }
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black transition flex items-center gap-1.5 shadow-md shadow-emerald-950/50 whitespace-nowrap"
                  title="Baixar planilha Excel (.xlsx) de Leads & Aulas Experimentais com Funil de Conversão, Média de Dias de Espera e Demanda por Horário"
                >
                  <span>📊</span>
                  <span>Excel Leads & Funil (.xlsx)</span>
                </button>
              </div>
            </div>

            {/* FAIXA DE MÉDIAS E INDICADORES DO FUNIL DE LEADS */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-[#111114] border border-zinc-800/80 rounded-xl p-3 text-xs">
              <div>
                <span className="text-[10px] font-bold uppercase text-zinc-500 block">Total no Funil</span>
                <span className="text-sm sm:text-base font-black text-white">
                  {(agendamentos.pendentes?.length || 0) + (agendamentos.posAula?.length || 0)} leads ativos
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-zinc-500 block">Taxa de Aula Realizada</span>
                <span className="text-sm sm:text-base font-black text-emerald-400">
                  {(agendamentos.pendentes?.length || 0) + (agendamentos.posAula?.length || 0) > 0
                    ? (
                        ((agendamentos.posAula?.length || 0) /
                          ((agendamentos.pendentes?.length || 0) + (agendamentos.posAula?.length || 0))) *
                        100
                      ).toFixed(1)
                    : '0.0'}
                  % ({agendamentos.posAula?.length || 0} pós-aula)
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-zinc-500 block">Média Dias Pós-Aula</span>
                <span className="text-sm sm:text-base font-black text-amber-400">
                  {(agendamentos.posAula?.length || 0) > 0
                    ? (
                        agendamentos.posAula.reduce(
                          (acc: number, l: any) => acc + (Number(l.diasDesdeAula) || 0),
                          0
                        ) / agendamentos.posAula.length
                      ).toFixed(1)
                    : '0.0'}{' '}
                  dias
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-zinc-500 block">Leads Quentes (≤ 3 dias)</span>
                <span className="text-sm sm:text-base font-black text-red-400">
                  {
                    (agendamentos.posAula || []).filter((l: any) => (Number(l.diasDesdeAula) || 0) <= 3)
                      .length
                  }{' '}
                  prontos p/ fechar
                </span>
              </div>
            </div>

            {subAbaExperimental === 'pendentes' ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-[#1A1A1E] text-zinc-400 uppercase text-[11px] tracking-wider">
                    <tr>
                      <th className="p-3">Nome</th>
                      <th className="p-3">Telefone</th>
                      <th className="p-3">Data Prevista</th>
                      <th className="p-3 text-right">Ação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60">
                    {agendamentos.pendentes
                      ?.filter((ag: any) => {
                        if (!buscaAgendamento.trim()) return true;
                        const t = buscaAgendamento.trim().toLowerCase();
                        return (ag.nome && ag.nome.toLowerCase().includes(t)) || (ag.telefone && ag.telefone.includes(t));
                      })
                      .map((ag: any) => (
                      <tr key={ag.id} className="hover:bg-zinc-800/30">
                        <td className="p-3 font-bold text-white">{ag.nome}</td>
                        <td className="p-3 text-zinc-300">{ag.telefone}</td>
                        <td className="p-3 text-zinc-300">{ag.data} às {ag.horario}</td>
                        <td className="p-3 text-right">
                          <div className="flex items-center justify-end gap-1.5 flex-wrap">
                            {/* MÓDULO 4: BOTÃO AVISAR NO WHATSAPP */}
                            <button
                              type="button"
                              onClick={() => handleAvisarExperimentalWhatsApp(ag)}
                              className="px-2.5 py-1 rounded bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white border border-emerald-500/30 text-xs font-bold transition flex items-center gap-1"
                              title="Enviar confirmação de agendamento experimental via WhatsApp"
                            >
                              <span>📲 Avisar no WhatsApp</span>
                            </button>
                            <button 
                              type="button"
                              onClick={() => marcarAulaRealizada(ag.id)}
                              className="px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white text-xs font-bold transition"
                              title="Marcar que o lead realizou a aula experimental"
                            >
                              ✓ Fez a Aula
                            </button>
                            <button
                              type="button"
                              onClick={() => abrirModalMatricula(ag)}
                              className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition flex items-center gap-1 shadow-sm"
                              title="Efetivar matrícula completa do aluno com todos os dados"
                            >
                              <span>🎓 Fez a Matrícula</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-[#1A1A1E] text-zinc-400 uppercase text-[11px] tracking-wider">
                    <tr>
                      <th className="p-3">Lead (Fez Aula)</th>
                      <th className="p-3">Dias Desde o Treino</th>
                      <th className="p-3">Observação</th>
                      <th className="p-3 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60">
                    {agendamentos.posAula
                      ?.filter((ag: any) => {
                        if (!buscaAgendamento.trim()) return true;
                        const t = buscaAgendamento.trim().toLowerCase();
                        return (ag.nome && ag.nome.toLowerCase().includes(t)) || (ag.telefone && ag.telefone.includes(t));
                      })
                      .map((ag: any) => (
                      <tr key={ag.id} className="hover:bg-zinc-800/30">
                        <td className="p-3 font-bold text-white">
                          {ag.nome}
                          <span className="block text-[11px] text-zinc-400 font-normal">{ag.telefone}</span>
                        </td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                            ag.diasDesdeAula > 3 ? 'bg-red-500/20 text-red-400' : 'bg-green-500/20 text-green-400'
                          }`}>
                            {ag.diasDesdeAula} dias atrás
                          </span>
                        </td>
                        <td className="p-3 text-zinc-400 text-xs italic">{ag.observacao || 'Sem observação'}</td>
                        <td className="p-3 text-right">
                          <button 
                            type="button"
                            onClick={() => abrirModalMatricula(ag)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition flex items-center gap-1.5 ml-auto shadow-md shadow-emerald-950/40"
                            title="Efetivar matrícula completa do aluno com todos os dados preenchidos"
                          >
                            <span>🎓 Fez a Matrícula</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

      </div>

        {/* CONTEÚDO DA ABA: CAIXA DIÁRIO OBRIGATÓRIO (FASE 1) */}
        {abaAtiva === 'caixa_diario' && usuarioLogado?.cargo === 'ADMIN' && (
          <CashRegisterTab usuarioLogado={usuarioLogado} />
        )}

        {/* CONTEÚDO DA ABA: COMISSIONAMENTO DINÂMICO DE PROFESSORES (FASE 1) */}
        {abaAtiva === 'comissoes' && usuarioLogado?.cargo === 'ADMIN' && (
          <TeacherCommissionsTab />
        )}

        {/* CONTEÚDO DA ABA: DASHBOARD DE OCUPAÇÃO & HEATMAP (FASE 1) */}
        {abaAtiva === 'ocupacao' && (
          <OccupancyDashboardTab />
        )}

        {/* CONTEÚDO DA ABA: VOUCHERS & RESGATES DA LOJA NA RECEPÇÃO (FASE 1) */}
        {abaAtiva === 'resgates_loja' && (
          <AdminStoreRedemptionsTab usuarioLogado={usuarioLogado} />
        )}

      {/* MODAL NOVO ALUNO */}
      {showModal && (
        <div 
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowModal(false);
          }}
          className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-[99999] overflow-y-auto boru-scrollbar"
        >
          <div className="bg-[#141416] border border-zinc-800 p-6 rounded-2xl w-full max-w-md shadow-2xl my-auto">
            <h3 className="text-xl font-bold text-white mb-4">Matricular Novo Aluno</h3>
            <form onSubmit={criarAluno} className="space-y-3">
              <div>
                <label className="block text-zinc-400 text-xs font-semibold mb-1">Nome Completo</label>
                <input required type="text" value={novoAluno.nome} onChange={(e) => setNovoAluno({...novoAluno, nome: e.target.value})} className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2.5 text-sm text-white" />
              </div>
              <div>
                <label className="block text-zinc-400 text-xs font-semibold mb-1">CPF (Obrigatório)</label>
                <input required type="text" value={novoAluno.cpf} onChange={(e) => setNovoAluno({...novoAluno, cpf: e.target.value})} className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2.5 text-sm text-white" placeholder="000.000.000-00" />
              </div>
              <div>
                <label className="block text-amber-400 text-xs font-bold mb-1">Modalidade de Treino</label>
                <select
                  value={novoAluno.modalidade}
                  onChange={(e) => {
                    const mod = e.target.value;
                    setNovoAluno({
                      ...novoAluno,
                      modalidade: mod,
                      plano: mod === 'MMA' ? 'MMA (2x na semana)' : novoAluno.plano === 'MMA (2x na semana)' ? '2x na semana' : novoAluno.plano
                    });
                  }}
                  className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2.5 text-xs font-bold text-white"
                >
                  <option value="Muay Thai">🥊 Muay Thai Tradicional (Mestre Felipe Borü)</option>
                  <option value="MMA">🔥 MMA — Mixed Martial Arts (Felipe Borü & Marcos Marcelo • Ter/Qui 21h)</option>
                  <option value="Muay Thai & MMA">🥋 Muay Thai + MMA (Combo / Passaporte Livre)</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-zinc-400 text-xs font-semibold mb-1">WhatsApp</label>
                  <input type="text" value={novoAluno.telefone} onChange={(e) => setNovoAluno({...novoAluno, telefone: e.target.value})} className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2.5 text-sm text-white" />
                </div>
                <div>
                  <label className="block text-zinc-400 text-xs font-semibold mb-1">Plano</label>
                  <select
                    value={novoAluno.plano}
                    onChange={(e) => {
                      const pl = e.target.value;
                      setNovoAluno({
                        ...novoAluno,
                        plano: pl,
                        modalidade: pl.includes('MMA') ? 'MMA' : novoAluno.modalidade
                      });
                    }}
                    className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2.5 text-xs text-white"
                  >
                    <option value="2x na semana">2x na semana (R$ 130/mês)</option>
                    <option value="3x na semana">3x na semana (R$ 160/mês)</option>
                    <option value="5x na semana">5x na semana (R$ 200/mês)</option>
                    <option value="MMA (2x na semana)">🔥 MMA - 2x na semana (Ter/Qui 21h - R$ 250/mês)</option>
                    <option value="Todos os Horários">Todos os Horários (R$ 280/mês)</option>
                    <option value="Diária">Diária Avulsa (R$ 40/treino)</option>
                    <option value="Wellhub">Wellhub / Gympass (Individual)</option>
                    <option value="TotalPass">TotalPass (Individual)</option>
                  </select>
                </div>
              </div>
              {/* MÓDULO 1: FLAG BOLSISTA */}
              <div className="pt-2">
                <label className="flex items-center gap-2.5 cursor-pointer bg-purple-950/20 border border-purple-500/30 rounded-lg p-2.5">
                  <input
                    type="checkbox"
                    checked={novoAluno.is_bolsista}
                    onChange={(e) => setNovoAluno({...novoAluno, is_bolsista: e.target.checked})}
                    className="w-4 h-4 rounded accent-purple-500"
                  />
                  <div>
                    <span className="text-xs font-black text-purple-300 block">🎓 Aluno Bolsista Integral (is_bolsista)</span>
                    <span className="text-[10px] text-zinc-400">Não gera faturas mensais automáticas e nunca perde acesso por inadimplência.</span>
                  </div>
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 bg-zinc-800 text-zinc-300 rounded-lg text-xs font-bold">Cancelar</button>
                <button type="submit" className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold">Salvar Matrícula</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MÓDULO 5: MODAL DE BAIXA MANUAL COM DATEPICKER (CALENDÁRIO) */}
      {alunoBaixaModal && (
        <div 
          onClick={(e) => {
            if (e.target === e.currentTarget) setAlunoBaixaModal(null);
          }}
          className="fixed inset-0 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 z-[999999] overflow-y-auto boru-scrollbar"
        >
          <div className="bg-[#141416] border border-emerald-500/40 rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-4 my-auto">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div>
                <span className="text-[10px] uppercase font-black tracking-widest text-emerald-400 block">
                  Baixa Manual de Mensalidade (+30 dias)
                </span>
                <h3 className="text-lg font-black text-white">{alunoBaixaModal.nome}</h3>
              </div>
              <button
                onClick={() => setAlunoBaixaModal(null)}
                className="text-zinc-500 hover:text-white font-bold text-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={confirmarBaixaComCalendario} className="space-y-4">
              <div>
                <label className="block text-emerald-300 text-xs font-black mb-1 uppercase tracking-wider">
                  📅 Data Real do Pagamento (Calendário Obrigatório)
                </label>
                <p className="text-[11px] text-zinc-400 mb-2">
                  Selecione no calendário em qual data (passada ou presente) este pagamento ocorreu:
                </p>
                <input
                  type="date"
                  required
                  value={dataPagamentoBaixa}
                  onChange={(e) => setDataPagamentoBaixa(e.target.value)}
                  className="w-full bg-[#1A1A1E] border-2 border-emerald-500/50 rounded-xl px-3.5 py-2.5 text-sm text-white font-bold focus:outline-none focus:border-emerald-400"
                />
              </div>

              <div>
                <label className="block text-zinc-400 text-xs font-bold mb-1">Método de Recebimento</label>
                <select
                  value={metodoPagamentoBaixa}
                  onChange={(e) => setMetodoPagamentoBaixa(e.target.value)}
                  className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-xl px-3 py-2.5 text-xs text-white font-semibold"
                >
                  <option value="PIX / Presencial">PIX Presencial</option>
                  <option value="Dinheiro em Espécie">Dinheiro em Espécie</option>
                  <option value="Cartão Débito/Crédito">Cartão de Débito / Crédito</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setAlunoBaixaModal(null)}
                  className="px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvandoBaixaRapida}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-emerald-900/30"
                >
                  {salvandoBaixaRapida ? 'Confirmando...' : '✓ Confirmar Baixa (+30d)'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL NOVO PROFESSOR (EXCLUSIVO ADMIN) */}
      {showModalProf && (
        <div 
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowModalProf(false);
          }}
          className="fixed inset-0 bg-black/85 flex items-center justify-center p-3 sm:p-4 z-[99999] overflow-y-auto boru-scrollbar"
        >
          <div className="bg-[#141416] border border-zinc-800 p-5 sm:p-6 rounded-2xl w-full max-w-xl shadow-2xl my-auto">
            <h3 className="text-xl font-bold text-amber-400 mb-1">Cadastrar Professor / Usuário</h3>
            <p className="text-zinc-400 text-xs mb-4">Adicione um novo instrutor com permissão de lançar chamadas, gerenciar horários e graduar alunos.</p>
            
            <form onSubmit={criarProfessor} className="space-y-3">
              <div>
                <label className="block text-zinc-400 text-xs font-semibold mb-1">Nome Completo</label>
                <input required type="text" value={novoProfessor.nome} onChange={(e) => setNovoProfessor({...novoProfessor, nome: e.target.value})} className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2.5 text-sm text-white" placeholder="Ex: Felipe Borü" />
              </div>

              {/* DIRETRIZ 3 & MÓDULO 1: UPLOAD REAL DE FOTO DE PERFIL DO PROFESSOR */}
              <div className="pt-1">
                <FileUploadInput
                  label="Foto de Perfil do Professor (Storage Local / Sem URL Externa)"
                  value={novoProfessor.fotoPerfilUrl}
                  onChange={(url) => setNovoProfessor({ ...novoProfessor, fotoPerfilUrl: url })}
                  folder="professores"
                  helperText="Faça upload da foto oficial do professor (PNG, JPG ou WEBP)"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-amber-400 text-xs font-bold mb-1">CPF (Login do Professor - Obrigatório)</label>
                  <input required type="text" value={novoProfessor.cpf} onChange={(e) => setNovoProfessor({...novoProfessor, cpf: e.target.value})} className="w-full bg-[#1A1A1E] border border-amber-500/50 rounded-lg p-2.5 text-sm text-white font-mono" placeholder="000.000.000-00" />
                </div>
                <div>
                  <label className="block text-zinc-400 text-xs font-semibold mb-1">WhatsApp / Telefone</label>
                  <input type="text" value={novoProfessor.telefone} onChange={(e) => setNovoProfessor({...novoProfessor, telefone: e.target.value})} className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2.5 text-sm text-white" placeholder="(69) 99999-9999" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-zinc-400 text-xs font-semibold mb-1">E-mail (Contato / Opcional)</label>
                  <input type="email" value={novoProfessor.email} onChange={(e) => setNovoProfessor({...novoProfessor, email: e.target.value})} className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2.5 text-sm text-white" placeholder="professor@boru.com" />
                </div>
                <div>
                  <label className="block text-amber-400 text-xs font-bold mb-1">Senha Inicial (Registrada pelo Admin)</label>
                  <div className="relative">
                    <input 
                      required 
                      type={mostrarSenhaNovoProf ? "text" : "password"} 
                      value={novoProfessor.senha} 
                      onChange={(e) => setNovoProfessor({...novoProfessor, senha: e.target.value})} 
                      className="w-full bg-[#1A1A1E] border border-amber-500/50 rounded-lg p-2.5 pr-10 text-sm text-white" 
                      placeholder="Senha do professor" 
                    />
                    <button
                      type="button"
                      onClick={() => setMostrarSenhaNovoProf(!mostrarSenhaNovoProf)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white p-1"
                      title={mostrarSenhaNovoProf ? "Ocultar senha" : "Ver senha"}
                    >
                      {mostrarSenhaNovoProf ? (
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                        </svg>
                      ) : (
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                        </svg>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-zinc-400 text-xs font-semibold mb-1">Cargo no Sistema</label>
                <select value={novoProfessor.cargo} onChange={(e) => setNovoProfessor({...novoProfessor, cargo: e.target.value})} className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2.5 text-sm text-white">
                  <option value="PROFESSOR">🥋 Professor / Instrutor</option>
                  <option value="ATENDENTE">🎧 Atendente / Recepção (Matrículas, Alunos & Check-ins)</option>
                  <option value="ADMIN">👑 Administrador Geral</option>
                </select>
              </div>

              {/* SELEÇÃO DA ARTE MARCIAL E DURAÇÃO */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-zinc-800">
                <div>
                  <label className="block text-amber-400 text-xs font-bold mb-1">Arte Marcial / Modalidade</label>
                  <select 
                    value={novoProfessor.modalidade} 
                    onChange={(e) => {
                      const mod = e.target.value;
                      const primeiraGrad = graduacoesPorModalidade[mod]?.[0] || '';
                      setNovoProfessor({
                        ...novoProfessor,
                        modalidade: mod,
                        graduacao: primeiraGrad,
                        tempoPratica: (mod === 'Boxe' || mod === 'MMA') ? primeiraGrad : ''
                      });
                    }} 
                    className="w-full bg-[#1A1A1E] border border-amber-500/50 rounded-lg p-2.5 text-sm text-white font-bold"
                  >
                    <option value="Muay Thai">🥊 Muay Thai</option>
                    <option value="Jiu-Jitsu">🥋 Jiu-Jitsu</option>
                    <option value="Boxe">🥊 Boxe</option>
                    <option value="MMA">🤼 MMA</option>
                    <option value="Taekwondo">🥋 Taekwondo</option>
                    <option value="[DEV-SYSTEM]">💻 [DEV-SYSTEM] - Desenvolvimento de Software</option>
                    <option value="Administração Geral">🏢 Administração Geral</option>
                  </select>
                </div>

                <div>
                  <label className="block text-zinc-300 text-xs font-semibold mb-1">Duração de Cada Aula</label>
                  <select 
                    value={novoProfessor.tempoAula} 
                    onChange={(e) => setNovoProfessor({...novoProfessor, tempoAula: e.target.value})} 
                    className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2.5 text-sm text-white font-medium"
                  >
                    {temposDeAula.map(t => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* GRADUAÇÃO DINÂMICA OU TEMPO DE PRÁTICA */}
              <div>
                <label className="block text-zinc-300 text-xs font-semibold mb-1">
                  {novoProfessor.modalidade === '[DEV-SYSTEM]'
                    ? 'Função & Nível Técnico / Atuação ([DEV-SYSTEM])'
                    : novoProfessor.modalidade === 'Administração Geral'
                    ? 'Função Administrativa & Gestão'
                    : novoProfessor.modalidade === 'Boxe' || novoProfessor.modalidade === 'MMA'
                    ? `Tempo de Prática / Experiência (${novoProfessor.modalidade})`
                    : `Graduação de Faixa / Prajied (${novoProfessor.modalidade})`}
                </label>
                
                <select 
                  value={novoProfessor.graduacao} 
                  onChange={(e) => setNovoProfessor({
                    ...novoProfessor, 
                    graduacao: e.target.value,
                    tempoPratica: (novoProfessor.modalidade === 'Boxe' || novoProfessor.modalidade === 'MMA') ? e.target.value : novoProfessor.tempoPratica
                  })} 
                  className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2.5 text-sm text-white font-medium"
                >
                  {(graduacoesPorModalidade[novoProfessor.modalidade] || []).map(g => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>

                {(novoProfessor.modalidade === 'Boxe' || novoProfessor.modalidade === 'MMA') && (
                  <div className="mt-2">
                    <input 
                      type="text" 
                      value={novoProfessor.tempoPratica} 
                      onChange={(e) => setNovoProfessor({...novoProfessor, tempoPratica: e.target.value, graduacao: e.target.value})} 
                      placeholder="Ou digite o cartel / experiência (Ex: 8 anos de ringue, 12 lutas profissionais)"
                      className="w-full bg-[#1A1A1E] border border-zinc-700/80 rounded-lg p-2 text-xs text-zinc-300 placeholder-zinc-500"
                    />
                  </div>
                )}
              </div>

              {/* TEMPO QUE O PROFESSOR TEM DE AULAS (DOCÊNCIA) E CARGA HORÁRIA */}
              <div className="pt-2 border-t border-zinc-800 space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-amber-300 text-xs font-bold mb-1">
                      Tempo de Aulas / Docência
                    </label>
                    <select
                      value={novoProfessor.tempoDocencia}
                      onChange={(e) => setNovoProfessor({...novoProfessor, tempoDocencia: e.target.value})}
                      className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2 text-xs text-white"
                    >
                      {opcoesTempoDocencia.map(op => (
                        <option key={op} value={op}>{op}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-zinc-400 text-xs font-semibold mb-1">
                      Carga Horária Semanal
                    </label>
                    <input 
                      type="text" 
                      value={novoProfessor.cargaHorariaSemanal} 
                      onChange={(e) => setNovoProfessor({...novoProfessor, cargaHorariaSemanal: e.target.value})} 
                      placeholder="Ex: 8 horas/semana, 12h/sem"
                      className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2 text-xs text-white placeholder-zinc-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-zinc-400 text-xs font-semibold mb-1">
                    Grade de Horários das Aulas do Professor no CT
                  </label>
                  <input 
                    type="text" 
                    value={novoProfessor.horariosAula} 
                    onChange={(e) => setNovoProfessor({...novoProfessor, horariosAula: e.target.value})} 
                    placeholder="Ex: Seg, Qua e Sex (18h e 19h30) | Ter e Qui (07h)"
                    className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2 text-xs text-white placeholder-zinc-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-zinc-800">
                <button type="button" onClick={() => setShowModalProf(false)} className="px-4 py-2 bg-zinc-800 text-zinc-300 rounded-lg text-xs font-bold">Cancelar</button>
                <button type="submit" className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold">Criar Professor</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL EDITAR PROFESSOR (EXCLUSIVO ADMIN & MEU PERFIL) */}
      {showModalEditarProf && professorParaEditar && (
        <div 
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowModalEditarProf(false);
          }}
          className="fixed inset-0 bg-black/85 flex items-center justify-center p-3 sm:p-4 z-[99999] overflow-y-auto boru-scrollbar"
        >
          <div className="bg-[#141416] border border-zinc-800 p-5 sm:p-6 rounded-2xl w-full max-w-xl shadow-2xl my-auto">
            <h3 className="text-xl font-bold text-white mb-1">
              {professorParaEditar.id === usuarioLogado?.id ? '👤 Editar Meus Dados de Perfil' : 'Editar Dados do Professor'}
            </h3>
            <p className="text-zinc-400 text-xs mb-4">
              {professorParaEditar.id === usuarioLogado?.id 
                ? 'Atualize seu nome, foto de perfil oficial, CPF, telefone, e-mail e dados de graduação.' 
                : `Altere modalidade, faixa, tempo de aulas/docência e horários de ${professorParaEditar.nome}.`}
            </p>
            
            <form onSubmit={salvarEdicaoProfessor} className="space-y-3">
              <div>
                <label className="block text-zinc-400 text-xs font-semibold mb-1">Nome Completo</label>
                <input required type="text" value={professorParaEditar.nome} onChange={(e) => setProfessorParaEditar({...professorParaEditar, nome: e.target.value})} className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2.5 text-sm text-white" />
              </div>

              {/* DIRETRIZ 3 & MÓDULO 1: UPLOAD REAL DE FOTO DE PERFIL DO PROFESSOR */}
              <div className="pt-1">
                <FileUploadInput
                  label="Foto de Perfil (Storage Local / Sem URL Externa)"
                  value={professorParaEditar.fotoPerfilUrl || ''}
                  onChange={(url) => setProfessorParaEditar({ ...professorParaEditar, fotoPerfilUrl: url })}
                  folder="professores"
                  helperText="Faça upload da foto oficial (PNG, JPG ou WEBP)"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-amber-400 text-xs font-bold mb-1">CPF (Login Principal - Obrigatório)</label>
                  <input required type="text" value={professorParaEditar.cpf || ''} onChange={(e) => setProfessorParaEditar({...professorParaEditar, cpf: e.target.value})} className="w-full bg-[#1A1A1E] border border-amber-500/50 rounded-lg p-2.5 text-sm text-white font-mono" placeholder="000.000.000-00" />
                </div>
                <div>
                  <label className="block text-zinc-400 text-xs font-semibold mb-1">E-mail (Login Alternativo)</label>
                  <input type="email" value={professorParaEditar.email || ''} onChange={(e) => setProfessorParaEditar({...professorParaEditar, email: e.target.value})} className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2.5 text-sm text-white" placeholder="email@boru.com" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-zinc-400 text-xs font-semibold mb-1">WhatsApp / Telefone</label>
                  <input type="text" value={professorParaEditar.telefone || ''} onChange={(e) => setProfessorParaEditar({...professorParaEditar, telefone: e.target.value})} className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2.5 text-sm text-white" placeholder="(69) 99999-9999" />
                </div>
                <div>
                  <label className="block text-zinc-400 text-xs font-semibold mb-1">Cargo</label>
                  <select value={professorParaEditar.cargo} onChange={(e) => setProfessorParaEditar({...professorParaEditar, cargo: e.target.value})} className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2.5 text-sm text-white">
                    <option value="PROFESSOR">🥋 Professor / Instrutor</option>
                    <option value="ATENDENTE">🎧 Atendente / Recepção (Matrículas, Alunos & Check-ins)</option>
                    <option value="ADMIN">👑 Administrador Geral</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-zinc-800">
                <div>
                  <label className="block text-amber-400 text-xs font-bold mb-1">Arte Marcial / Modalidade</label>
                  <select 
                    value={professorParaEditar.modalidade} 
                    onChange={(e) => {
                      const mod = e.target.value;
                      const primeiraGrad = graduacoesPorModalidade[mod]?.[0] || '';
                      setProfessorParaEditar({
                        ...professorParaEditar,
                        modalidade: mod,
                        graduacao: primeiraGrad,
                        tempoPratica: (mod === 'Boxe' || mod === 'MMA') ? primeiraGrad : ''
                      });
                    }} 
                    className="w-full bg-[#1A1A1E] border border-amber-500/50 rounded-lg p-2.5 text-sm text-white font-bold"
                  >
                    <option value="Muay Thai">🥊 Muay Thai</option>
                    <option value="Jiu-Jitsu">🥋 Jiu-Jitsu</option>
                    <option value="Boxe">🥊 Boxe</option>
                    <option value="MMA">🤼 MMA</option>
                    <option value="Taekwondo">🥋 Taekwondo</option>
                    <option value="[DEV-SYSTEM]">💻 [DEV-SYSTEM] - Desenvolvimento de Software</option>
                    <option value="Administração Geral">🏢 Administração Geral</option>
                  </select>
                </div>

                <div>
                  <label className="block text-zinc-400 text-xs font-semibold mb-1">Duração de Cada Aula</label>
                  <select 
                    value={professorParaEditar.tempoAula || '60 min'} 
                    onChange={(e) => setProfessorParaEditar({...professorParaEditar, tempoAula: e.target.value})} 
                    className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2.5 text-sm text-white"
                  >
                    {temposDeAula.map(t => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-zinc-300 text-xs font-semibold mb-1">
                  {professorParaEditar.modalidade === '[DEV-SYSTEM]'
                    ? 'Função & Nível Técnico / Atuação ([DEV-SYSTEM])'
                    : professorParaEditar.modalidade === 'Administração Geral'
                    ? 'Função Administrativa & Gestão'
                    : professorParaEditar.modalidade === 'Boxe' || professorParaEditar.modalidade === 'MMA'
                    ? `Tempo de Prática / Experiência (${professorParaEditar.modalidade})`
                    : `Graduação de Faixa / Prajied (${professorParaEditar.modalidade})`}
                </label>
                
                <select 
                  value={professorParaEditar.graduacao} 
                  onChange={(e) => setProfessorParaEditar({
                    ...professorParaEditar, 
                    graduacao: e.target.value,
                    tempoPratica: (professorParaEditar.modalidade === 'Boxe' || professorParaEditar.modalidade === 'MMA') ? e.target.value : professorParaEditar.tempoPratica
                  })} 
                  className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2.5 text-sm text-white font-medium"
                >
                  {(graduacoesPorModalidade[professorParaEditar.modalidade] || []).map(g => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>

                {(professorParaEditar.modalidade === 'Boxe' || professorParaEditar.modalidade === 'MMA' || professorParaEditar.modalidade === '[DEV-SYSTEM]' || professorParaEditar.modalidade === 'Administração Geral') && (
                  <div className="mt-2">
                    <input 
                      type="text" 
                      value={professorParaEditar.graduacao || ''} 
                      onChange={(e) => setProfessorParaEditar({...professorParaEditar, graduacao: e.target.value, prajied_faixa: e.target.value})} 
                      placeholder="Ou digite o título / cargo personalizado (Ex: Desenvolvedor do Sistema [DEV-SYSTEM])"
                      className="w-full bg-[#1A1A1E] border border-zinc-700/80 rounded-lg p-2 text-xs text-zinc-300 placeholder-zinc-500"
                    />
                  </div>
                )}
              </div>

              {/* TEMPO QUE O PROFESSOR TEM DE AULAS (DOCÊNCIA) E CARGA HORÁRIA */}
              <div className="pt-2 border-t border-zinc-800 space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-amber-300 text-xs font-bold mb-1">
                      Tempo de Aulas / Docência
                    </label>
                    <input
                      type="text"
                      value={professorParaEditar.tempoDocencia || ''}
                      onChange={(e) => setProfessorParaEditar({...professorParaEditar, tempoDocencia: e.target.value})}
                      placeholder="Ex: 6 anos ministrando aulas"
                      className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-400 text-xs font-semibold mb-1">
                      Carga Horária Semanal
                    </label>
                    <input 
                      type="text" 
                      value={professorParaEditar.cargaHorariaSemanal || ''} 
                      onChange={(e) => setProfessorParaEditar({...professorParaEditar, cargaHorariaSemanal: e.target.value})} 
                      placeholder="Ex: 8 horas/semana"
                      className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2 text-xs text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-zinc-400 text-xs font-semibold mb-1">
                    Grade de Horários das Aulas do Professor no CT
                  </label>
                  <input 
                    type="text" 
                    value={professorParaEditar.horariosAula || ''} 
                    onChange={(e) => setProfessorParaEditar({...professorParaEditar, horariosAula: e.target.value})} 
                    placeholder="Ex: Seg, Qua e Sex (18h e 19h30)"
                    className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2 text-xs text-white"
                  />
                </div>
              </div>

              <div className="pt-2 bg-amber-500/10 border border-amber-500/30 rounded-xl p-3">
                <label className="block text-amber-300 text-xs font-bold mb-1">🔑 Alterar Senha do Professor (Exclusivo Administrador)</label>
                <p className="text-[11px] text-zinc-400 mb-2 leading-relaxed">
                  Caso o professor tenha esquecido a senha ou precise de uma nova, digite abaixo. Se deixar em branco, a senha atual continuará a mesma.
                </p>
                <div className="relative">
                  <input 
                    type={mostrarSenhaEditarProf ? "text" : "password"} 
                    value={professorParaEditar.senha || ''} 
                    onChange={(e) => setProfessorParaEditar({...professorParaEditar, senha: e.target.value})} 
                    placeholder="Digite a nova senha (ou deixe em branco)"
                    className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2 pr-9 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setMostrarSenhaEditarProf(!mostrarSenhaEditarProf)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white p-1"
                    title={mostrarSenhaEditarProf ? "Ocultar senha" : "Ver senha"}
                  >
                    {mostrarSenhaEditarProf ? (
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                      </svg>
                    ) : (
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-zinc-800">
                <button type="button" onClick={() => setShowModalEditarProf(false)} className="px-4 py-2 bg-zinc-800 text-zinc-300 rounded-lg text-xs font-bold">Cancelar</button>
                <button type="submit" className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold">Salvar Alterações</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL NOVO AVISO */}
      {showModalAviso && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-[99999]">
          <div className="bg-[#141416] border border-zinc-800 p-6 rounded-2xl w-full max-w-md shadow-2xl">
            <h3 className="text-xl font-bold text-white mb-3">Publicar no Mural</h3>
            <form onSubmit={criarAviso} className="space-y-3">
              <div>
                <label className="block text-zinc-400 text-xs font-semibold mb-1">Título do Aviso</label>
                <input required type="text" value={novoAviso.titulo} onChange={(e) => setNovoAviso({...novoAviso, titulo: e.target.value})} className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2.5 text-sm text-white" placeholder="Ex: Exame de Graduação" />
              </div>
              <div>
                <label className="block text-zinc-400 text-xs font-semibold mb-1">Categoria / Tipo</label>
                <select value={novoAviso.tipo} onChange={(e) => setNovoAviso({...novoAviso, tipo: e.target.value})} className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2.5 text-sm text-white">
                  <option value="GERAL">Geral</option>
                  <option value="URGENTE">Urgente</option>
                  <option value="GRADUACAO">Graduação / Prajied</option>
                  <option value="EVENTO">Evento / Workshop</option>
                </select>
              </div>
              <div>
                <label className="block text-zinc-400 text-xs font-semibold mb-1">Conteúdo da Mensagem</label>
                <textarea required rows={4} value={novoAviso.conteudo} onChange={(e) => setNovoAviso({...novoAviso, conteudo: e.target.value})} className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2.5 text-sm text-white" placeholder="Escreva o comunicado para os alunos..." />
              </div>
              <div className="flex items-center gap-2">
                <input type="checkbox" id="fixarAviso" checked={novoAviso.fixado} onChange={(e) => setNovoAviso({...novoAviso, fixado: e.target.checked})} className="rounded bg-zinc-800 border-zinc-700 text-red-600" />
                <label htmlFor="fixarAviso" className="text-xs text-zinc-300 font-semibold cursor-pointer">Fixar no topo do mural</label>
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setShowModalAviso(false)} className="px-4 py-2 bg-zinc-800 text-zinc-300 rounded-lg text-xs font-bold">Cancelar</button>
                <button type="submit" className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold">Publicar</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CONFIGURAÇÕES DA GALERIA DE FOTOS */}
      {showModalGaleria && (
        <div 
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowModalGaleria(false);
            }
          }}
          className="fixed inset-0 bg-black/85 flex items-center justify-center p-3 sm:p-4 z-[99999] overflow-y-auto boru-scrollbar"
        >
          <div className="bg-[#141416] border border-zinc-800 p-5 sm:p-6 rounded-2xl w-full max-w-4xl shadow-2xl my-auto space-y-6 max-h-[92vh] overflow-y-auto boru-scrollbar">
            
            {/* CABEÇALHO */}
            <div className="flex justify-between items-start border-b border-zinc-800/80 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 text-xl shrink-0">
                  🖼️
                </div>
                <div>
                  <h3 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2">
                    Configurações da Galeria de Fotos
                    <span className="text-[10px] bg-red-600/30 text-red-400 border border-red-500/40 px-2 py-0.5 rounded-full uppercase tracking-wider font-mono">
                      Página Inicial
                    </span>
                  </h3>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Adicione fotos do seu aparelho ou via URL e organize nas duas fileiras do carrossel da home.
                  </p>
                </div>
              </div>
              <button 
                type="button" 
                onClick={() => setShowModalGaleria(false)}
                className="text-zinc-400 hover:text-white text-lg font-bold p-1 transition"
                title="Fechar"
              >
                ✕
              </button>
            </div>

            {/* SEÇÃO 1: FORMULÁRIO DE ADIÇÃO DE NOVA FOTO */}
            <div className="bg-[#1A1A1E] border border-zinc-800/90 rounded-xl p-4 sm:p-5 space-y-4 shadow-inner">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <span>➕ Adicionar Nova Foto</span>
                </h4>
                <span className="text-[11px] text-zinc-400">Suporta upload do celular/PC ou link direto</span>
              </div>

              <form onSubmit={adicionarFotoGaleria} className="space-y-4">
                {/* UPLOAD DE ARQUIVO OU URL */}
                <FileUploadInput
                  label="📸 Imagem da Foto (Upload do PC / Celular ou Link Web)"
                  value={novaFotoGaleria.url}
                  onChange={(uploadedUrl) => setNovaFotoGaleria({ ...novaFotoGaleria, url: uploadedUrl })}
                  folder="galeria_fotos"
                  helperText="Clique em 'Escolher Arquivo Local' para selecionar foto do seu dispositivo (JPG, PNG, WEBP)"
                />

                {novaFotoGaleria.url && (
                  <div className="relative h-40 w-full sm:w-72 rounded-xl overflow-hidden border border-zinc-700 bg-zinc-900 group">
                    <img
                      src={novaFotoGaleria.url}
                      alt="Pré-visualização"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                      <button
                        type="button"
                        onClick={() => setNovaFotoGaleria({ ...novaFotoGaleria, url: '' })}
                        className="px-2.5 py-1.5 rounded-lg bg-red-600/90 hover:bg-red-700 text-white text-xs font-bold transition flex items-center gap-1 shadow-lg"
                      >
                        🗑️ Limpar Foto
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-zinc-400 text-xs font-semibold mb-1">
                      Título Superior (Em destaque)
                    </label>
                    <input 
                      type="text" 
                      value={novaFotoGaleria.titulo} 
                      onChange={(e) => setNovaFotoGaleria({ ...novaFotoGaleria, titulo: e.target.value })} 
                      className="w-full bg-[#141416] border border-zinc-700 rounded-lg p-2.5 text-xs sm:text-sm text-white focus:border-amber-500 outline-none transition" 
                      placeholder="Ex: TÉCNICA DE CHUTE ou SPARRING" 
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-400 text-xs font-semibold mb-1">
                      Subtítulo / Legenda (Em itálico)
                    </label>
                    <input 
                      type="text" 
                      value={novaFotoGaleria.subtitulo} 
                      onChange={(e) => setNovaFotoGaleria({ ...novaFotoGaleria, subtitulo: e.target.value })} 
                      className="w-full bg-[#141416] border border-zinc-700 rounded-lg p-2.5 text-xs sm:text-sm text-white focus:border-amber-500 outline-none transition" 
                      placeholder="Ex: Potência, foco & guarda firme" 
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                  <div>
                    <label className="block text-zinc-400 text-xs font-semibold mb-1">
                      Em qual fileira do carrossel exibir?
                    </label>
                    <select
                      value={novaFotoGaleria.fileira}
                      onChange={(e) => setNovaFotoGaleria({ ...novaFotoGaleria, fileira: e.target.value as 'superior' | 'inferior' })}
                      className="w-full bg-[#141416] border border-zinc-700 rounded-lg p-2.5 text-xs sm:text-sm text-white focus:border-amber-500 outline-none transition"
                    >
                      <option value="superior">⬆️ Fileira Superior (Desliza para a esquerda)</option>
                      <option value="inferior">⬇️ Fileira Inferior (Desliza para a direita)</option>
                    </select>
                  </div>
                  <div className="sm:pt-5">
                    <button
                      type="submit"
                      disabled={salvandoFotoGaleria || !novaFotoGaleria.url}
                      className="w-full px-4 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold transition flex items-center justify-center gap-2 shadow-md shadow-red-900/40"
                    >
                      {salvandoFotoGaleria ? (
                        <span>⏳ Salvando na Galeria...</span>
                      ) : (
                        <span>➕ Adicionar Foto à Galeria</span>
                      )}
                    </button>
                  </div>
                </div>
              </form>
            </div>

            {/* SEÇÃO 2: LISTAGEM DE FOTOS ATIVAS NA GALERIA */}
            <div className="space-y-4">
              <div className="flex justify-between items-center flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-bold text-white">Fotos Atuais no Carrossel</h4>
                  <span className="text-xs bg-zinc-800 text-zinc-300 px-2 py-0.5 rounded-full border border-zinc-700 font-mono">
                    {fotosGaleria.length} foto(s)
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={carregarFotosGaleria}
                    disabled={carregandoGaleria}
                    className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-semibold transition"
                    title="Recarregar lista"
                  >
                    🔄 Atualizar
                  </button>
                  <button
                    type="button"
                    onClick={restaurarFotosPadrao}
                    className="px-3 py-1.5 rounded-lg bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 border border-amber-500/40 text-xs font-semibold transition"
                    title="Voltar para as 6 fotos originais do CT BORÜ"
                  >
                    ⏮️ Restaurar Originais
                  </button>
                </div>
              </div>

              {carregandoGaleria ? (
                <div className="py-12 text-center text-zinc-400 text-xs">
                  Carregando fotos da galeria...
                </div>
              ) : fotosGaleria.length === 0 ? (
                <div className="py-8 text-center bg-[#1A1A1E] border border-zinc-800 rounded-xl text-zinc-400 text-xs">
                  Nenhuma foto cadastrada. Adicione uma foto no formulário acima ou clique em "Restaurar Originais".
                </div>
              ) : (
                <div className="space-y-6">
                  {/* GRUPO FILEIRA SUPERIOR */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-red-500"></span>
                      <h5 className="text-xs font-bold text-zinc-300 uppercase tracking-wider">
                        Fileira Superior ({fotosGaleria.filter(f => f.fileira === 'superior').length})
                      </h5>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                      {fotosGaleria
                        .filter(f => f.fileira === 'superior')
                        .map(foto => (
                          <div 
                            key={foto.id} 
                            className="bg-[#1A1A1E] border border-zinc-800 rounded-xl overflow-hidden group hover:border-red-600/60 transition shadow-md flex flex-col justify-between"
                          >
                            <div className="relative h-32 w-full bg-zinc-900 overflow-hidden">
                              <img 
                                src={foto.url} 
                                alt={foto.titulo || 'Foto Galeria'} 
                                className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                                onError={(e: any) => { e.target.src = '/galeria-treino-chute.jpg'; }}
                              />
                              <span className="absolute top-2 left-2 text-[10px] font-mono uppercase bg-red-600/90 text-white px-2 py-0.5 rounded shadow">
                                Superior
                              </span>
                            </div>

                            <div className="p-3 space-y-1">
                              <p className="text-xs font-bold text-white truncate">
                                {foto.titulo || 'Sem título'}
                              </p>
                              <p className="text-[11px] text-zinc-400 truncate italic">
                                {foto.subtitulo || 'Sem legenda'}
                              </p>
                              <div className="pt-2 flex justify-between items-center border-t border-zinc-800/80">
                                <span className="text-[10px] text-zinc-500 font-mono">
                                  {foto.criadoEm ? new Date(foto.criadoEm).toLocaleDateString('pt-BR') : 'Padrão'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => removerFotoGaleria(foto.id)}
                                  className="text-red-400 hover:text-red-300 hover:bg-red-500/10 px-2 py-1 rounded text-xs transition flex items-center gap-1 font-semibold"
                                  title="Excluir foto da galeria"
                                >
                                  🗑️ Excluir
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>

                  {/* GRUPO FILEIRA INFERIOR */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                      <h5 className="text-xs font-bold text-zinc-300 uppercase tracking-wider">
                        Fileira Inferior ({fotosGaleria.filter(f => f.fileira === 'inferior').length})
                      </h5>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                      {fotosGaleria
                        .filter(f => f.fileira === 'inferior')
                        .map(foto => (
                          <div 
                            key={foto.id} 
                            className="bg-[#1A1A1E] border border-zinc-800 rounded-xl overflow-hidden group hover:border-amber-500/60 transition shadow-md flex flex-col justify-between"
                          >
                            <div className="relative h-32 w-full bg-zinc-900 overflow-hidden">
                              <img 
                                src={foto.url} 
                                alt={foto.titulo || 'Foto Galeria'} 
                                className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                                onError={(e: any) => { e.target.src = '/galeria-mestre-aluno.jpg'; }}
                              />
                              <span className="absolute top-2 left-2 text-[10px] font-mono uppercase bg-amber-600/90 text-white px-2 py-0.5 rounded shadow">
                                Inferior
                              </span>
                            </div>

                            <div className="p-3 space-y-1">
                              <p className="text-xs font-bold text-white truncate">
                                {foto.titulo || 'Sem título'}
                              </p>
                              <p className="text-[11px] text-zinc-400 truncate italic">
                                {foto.subtitulo || 'Sem legenda'}
                              </p>
                              <div className="pt-2 flex justify-between items-center border-t border-zinc-800/80">
                                <span className="text-[10px] text-zinc-500 font-mono">
                                  {foto.criadoEm ? new Date(foto.criadoEm).toLocaleDateString('pt-BR') : 'Padrão'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => removerFotoGaleria(foto.id)}
                                  className="text-red-400 hover:text-red-300 hover:bg-red-500/10 px-2 py-1 rounded text-xs transition flex items-center gap-1 font-semibold"
                                  title="Excluir foto da galeria"
                                >
                                  🗑️ Excluir
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* RODAPÉ DO MODAL */}
            <div className="flex justify-end pt-4 border-t border-zinc-800/80">
              <button 
                type="button" 
                onClick={() => setShowModalGaleria(false)} 
                className="px-5 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg text-xs font-bold transition"
              >
                Concluir & Fechar
              </button>
            </div>

          </div>
        </div>
      )}

      {/* MODAL NOVO / EDITAR PRODUTO NA LOJA (COM UPLOAD DE IMAGEM LOCAL DO PC OU CELULAR) */}
      {showModalProduto && (
        <div 
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowModalProduto(false);
              setProdutoEditandoId(null);
            }
          }}
          className="fixed inset-0 bg-black/85 flex items-center justify-center p-4 z-[99999] overflow-y-auto boru-scrollbar"
        >
          <div className="bg-[#141416] border border-zinc-800 p-6 rounded-2xl w-full max-w-lg shadow-2xl my-auto">
            <div className="flex justify-between items-center mb-4">
              <div>
                <h3 className="text-xl font-bold text-white">
                  {produtoEditandoId ? 'Editar Produto na Loja' : 'Adicionar Produto na Loja'}
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Envie uma foto baixada no seu computador ou direto da galeria/câmera do celular.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowModalProduto(false);
                  setProdutoEditandoId(null);
                }}
                className="text-zinc-500 hover:text-white text-lg font-bold"
              >
                ✕
              </button>
            </div>
            <form onSubmit={criarProduto} className="space-y-3.5">
              <div>
                <label className="block text-zinc-400 text-xs font-semibold mb-1">Nome do Produto</label>
                <input required type="text" value={novoProduto.nome} onChange={(e) => setNovoProduto({...novoProduto, nome: e.target.value})} className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2.5 text-sm text-white" placeholder="Ex: Luva Muay Thai 14oz" />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-zinc-400 text-xs font-semibold mb-1">Categoria</label>
                  <select value={novoProduto.categoria} onChange={(e) => setNovoProduto({...novoProduto, categoria: e.target.value})} className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2.5 text-xs sm:text-sm text-white">
                    <option value="PROTETOR_BUCAL">Protetor Bucal</option>
                    <option value="LUVAS">Luvas</option>
                    <option value="CANELEIRAS">Caneleiras</option>
                    <option value="BANDAGENS">Bandagens</option>
                    <option value="ALIMENTOS">Alimentos & Bebidas</option>
                  </select>
                </div>
                <div>
                  <label className="block text-zinc-400 text-xs font-semibold mb-1">Preço (R$)</label>
                  <input required type="number" step="0.5" value={novoProduto.preco} onChange={(e) => setNovoProduto({...novoProduto, preco: e.target.value})} className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2.5 text-sm text-white" placeholder="Ex: 45.00" />
                </div>
                <div>
                  <label className="block text-zinc-400 text-xs font-semibold mb-1">Estoque</label>
                  <input type="number" value={novoProduto.estoque} onChange={(e) => setNovoProduto({...novoProduto, estoque: e.target.value})} className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2.5 text-sm text-white" />
                </div>
              </div>

              {/* UPLOAD DE ARQUIVO DO COMPUTADOR OU CELULAR */}
              <div className="pt-2 border-t border-zinc-800 space-y-2.5">
                <FileUploadInput
                  label="📸 Foto do Produto (Baixada no Computador ou Galeria do Celular)"
                  value={novoProduto.imagemUrl}
                  onChange={(uploadedUrl) => setNovoProduto({ ...novoProduto, imagemUrl: uploadedUrl })}
                  folder="produtos_loja"
                  helperText="Clique em 'Escolher Arquivo Local' para enviar foto do PC ou Celular (PNG, JPG, WEBP)"
                />

                {novoProduto.imagemUrl && (
                  <div className="relative h-36 w-full rounded-xl overflow-hidden border border-zinc-700 bg-zinc-900">
                    <img
                      src={novoProduto.imagemUrl}
                      alt="Pré-visualização do Produto"
                      className="w-full h-full object-contain bg-black/50"
                    />
                    <button
                      type="button"
                      onClick={() => setNovoProduto({ ...novoProduto, imagemUrl: '' })}
                      className="absolute top-2 right-2 px-2 py-1 rounded bg-black/80 hover:bg-red-600 text-white text-[10px] font-bold transition"
                    >
                      ✕ Remover Foto
                    </button>
                  </div>
                )}

                <div>
                  <label className="block text-zinc-500 text-[11px] font-semibold mb-1">
                    Ou cole uma URL de Imagem externa (Opcional)
                  </label>
                  <input
                    type="text"
                    value={novoProduto.imagemUrl?.startsWith('data:') ? '' : novoProduto.imagemUrl}
                    onChange={(e) => setNovoProduto({ ...novoProduto, imagemUrl: e.target.value })}
                    className="w-full bg-[#1A1A1E] border border-zinc-800 rounded-lg p-2 text-xs text-zinc-300"
                    placeholder="https://... (opcional se você já escolheu uma foto acima)"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => {
                    setShowModalProduto(false);
                    setProdutoEditandoId(null);
                  }}
                  className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg text-xs font-bold transition"
                >
                  Cancelar
                </button>
                <button type="submit" className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold transition shadow-lg shadow-red-900/30">
                  {produtoEditandoId ? 'Salvar Alterações' : 'Cadastrar Produto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CALENDÁRIO & FREQUÊNCIA DETALHADA COM PORCENTAGENS */}
      {alunoSelecionado && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setAlunoSelecionado(null);
          }}
          className="fixed inset-0 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 z-[999999] overflow-y-auto boru-scrollbar"
        >
          {loadingCalendario || !calendarioDados ? (
            <div className="bg-[#141416] border border-zinc-800 rounded-2xl w-full max-w-sm p-7 shadow-2xl flex flex-col items-center justify-center gap-4 text-center my-auto">
              <div className="w-10 h-10 border-4 border-red-600 border-t-transparent rounded-full animate-spin"></div>
              <div>
                <h4 className="text-base font-black text-white">Carregando Calendário...</h4>
                <p className="text-xs text-zinc-400 mt-1">{alunoSelecionado.nome}</p>
              </div>
              <button
                type="button"
                onClick={() => setAlunoSelecionado(null)}
                className="px-4 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-zinc-300 transition"
              >
                Cancelar
              </button>
            </div>
          ) : (
            <div className="bg-[#141416] border border-zinc-800 rounded-2xl w-full max-w-3xl p-4 sm:p-6 md:p-7 shadow-2xl my-auto max-h-[92vh] overflow-y-auto boru-scrollbar">
            <div className="flex justify-between items-start mb-6">
              <div>
                <h3 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
                  📅 Frequência: {alunoSelecionado.nome}
                </h3>
                <p className="text-xs sm:text-sm text-zinc-400">
                  Plano: <strong className="text-white">{alunoSelecionado.plano}</strong> • Prajied: <strong className="text-red-400">{alunoSelecionado.prajied}</strong>
                </p>
              </div>
              <button 
                onClick={() => setAlunoSelecionado(null)}
                className="text-zinc-500 hover:text-white text-lg font-bold p-1"
              >
                ✕
              </button>
            </div>

            {/* DESTAQUE DE FREQUÊNCIA SEMANAL PARA ALUNOS DE DIÁRIA OU CONVÊNIO */}
            {isDiariaOuConvenio(alunoSelecionado.plano) && (
              <div className="bg-gradient-to-r from-red-950/40 via-[#1A1A1E] to-[#141416] border border-red-500/30 rounded-xl p-4 mb-5 shadow-lg">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xl">⚡</span>
                      <h4 className="text-sm font-bold text-white">Frequência Individual da Semana Atual</h4>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                        {alunoSelecionado.plano}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400 mt-1">
                      Dias frequentados nesta semana: <strong className="text-zinc-200">{calendarioDados.estatisticas?.frequenciaSemanal?.diasFormatadosTexto || 'Nenhum treino registrado'}</strong>
                    </p>
                  </div>
                  <div className="bg-black/50 px-4 py-2 rounded-lg border border-zinc-800 text-center sm:text-right min-w-[120px]">
                    <span className="text-[10px] uppercase font-bold text-zinc-400 block">Nesta Semana</span>
                    <span className="text-2xl font-black text-amber-400">
                      {calendarioDados.estatisticas?.frequenciaSemanal?.totalNaSemana || 0}
                    </span>
                    <span className="text-xs text-zinc-400 ml-1">treino(s)</span>
                  </div>
                </div>
              </div>
            )}

            {/* CARDS COM AS PORCENTAGENS REQUISITADAS */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
              <div className="bg-[#1A1A1E] border border-zinc-800 rounded-xl p-3">
                <p className="text-[10px] uppercase font-bold text-green-400 mb-0.5">🟢 Presença Real</p>
                <p className="text-2xl font-black text-white">{calendarioDados.estatisticas.porcentagemPresenca}%</p>
                <span className="text-[10px] text-zinc-500">{calendarioDados.estatisticas.presentes} aulas feitas</span>
              </div>
              <div className="bg-[#1A1A1E] border border-zinc-800 rounded-xl p-3">
                <p className="text-[10px] uppercase font-bold text-blue-400 mb-0.5">🔵 Ausência Doença</p>
                <p className="text-2xl font-black text-blue-400">{calendarioDados.estatisticas.porcentagemDoenca}%</p>
                <span className="text-[10px] text-zinc-500">{calendarioDados.estatisticas.doenca} com atestado</span>
              </div>
              <div className="bg-[#1A1A1E] border border-zinc-800 rounded-xl p-3">
                <p className="text-[10px] uppercase font-bold text-red-400 mb-0.5">🔴 Falta Comum</p>
                <p className="text-2xl font-black text-red-500">{calendarioDados.estatisticas.porcentagemFalta}%</p>
                <span className="text-[10px] text-zinc-500">{calendarioDados.estatisticas.faltasNaoJustificadas} sem aviso</span>
              </div>
              <div className="bg-[#1A1A1E] border border-zinc-800 rounded-xl p-3">
                <p className="text-[10px] uppercase font-bold text-amber-400 mb-0.5">⭐ Presença Efetiva</p>
                <p className="text-2xl font-black text-amber-400">{calendarioDados.estatisticas.porcentagemGeral}%</p>
                <span className="text-[10px] text-zinc-500">Considera atestados</span>
              </div>
            </div>

            {/* MÊS E DIAS */}
            <div className="flex justify-between items-center mb-4">
              <h4 className="text-sm sm:text-base font-bold text-white">
                Mês: {mesCalendario} / {anoCalendario}
              </h4>
              <div className="flex gap-2">
                <button onClick={() => mudarMesCalendario(-1)} className="px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 text-xs font-bold rounded">← Anterior</button>
                <button onClick={() => mudarMesCalendario(1)} className="px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 text-xs font-bold rounded">Próximo →</button>
              </div>
            </div>

            <p className="text-[11px] text-zinc-400 mb-2">Clique em qualquer dia para registrar Presença, Falta ou Doença:</p>

            {/* Grid dos dias */}
            <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-bold text-zinc-500 mb-1">
              <div>Dom</div><div>Seg</div><div>Ter</div><div>Qua</div><div>Qui</div><div>Sex</div><div>Sáb</div>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: new Date(anoCalendario, mesCalendario - 1, 1).getDay() }).map((_, i) => (
                <div key={`emp-${i}`} className="h-16 rounded bg-zinc-900/20"></div>
              ))}
              {Array.from({ length: new Date(anoCalendario, mesCalendario, 0).getDate() }).map((_, i) => {
                const dia = i + 1;
                const dataIso = `${anoCalendario}-${String(mesCalendario).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
                const pres = calendarioDados.presencasPorDia?.[dataIso]?.[0];
                return (
                  <button
                    key={`d-${dia}`}
                    onClick={() => abrirAcaoDia(dataIso)}
                    className={`h-16 p-1.5 rounded-lg border text-left flex flex-col justify-between transition hover:scale-105 ${
                      pres?.status === 'PRESENTE' ? 'bg-green-500/20 border-green-500/50 text-white' :
                      pres?.status === 'DOENCA' ? 'bg-blue-500/20 border-blue-500/50 text-white' :
                      pres?.status === 'FALTA' ? 'bg-red-500/20 border-red-500/50 text-white' :
                      'bg-[#1A1A1E] border-zinc-800 text-zinc-400'
                    }`}
                  >
                    <span className="font-bold text-xs">{dia}</span>
                    <span className="text-[9px] font-bold truncate">
                      {pres?.status === 'PRESENTE' ? '✓ Presente' :
                       pres?.status === 'DOENCA' ? '🩺 Doença' :
                       pres?.status === 'FALTA' ? '✗ Falta' : '+ Marcar'}
                    </span>
                  </button>
                );
              })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* MODAL AÇÃO DO DIA (PRESENÇA / FALTA / DOENÇA) */}
      {modalAcaoDia && (
        <div 
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalAcaoDia(false);
          }}
          className="fixed inset-0 bg-black/90 flex items-center justify-center p-4 z-[999999] overflow-y-auto boru-scrollbar"
        >
          <div className="bg-[#141416] border border-zinc-800 p-5 rounded-2xl w-full max-w-sm shadow-2xl my-auto">
            <h4 className="text-base font-bold text-white mb-2">Lançar Registro para {diaSelecionadoAcao}</h4>
            
            <div className="space-y-3">
              <div>
                <label className="block text-zinc-400 text-xs font-semibold mb-1">Status da Chamada</label>
                <select 
                  value={statusAcaoDia} 
                  onChange={(e) => setStatusAcaoDia(e.target.value)}
                  className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2.5 text-xs text-white"
                >
                  <option value="PRESENTE">🟢 PRESENTE (Treinou normalmente)</option>
                  <option value="DOENCA">🔵 FALTA POR DOENÇA (Com atestado médico)</option>
                  <option value="FALTA">🔴 FALTA NÃO JUSTIFICADA (Sem comparecimento)</option>
                  <option value="JUSTIFICADO">ℹ️ OUTRA JUSTIFICATIVA (Trabalho/Viagem)</option>
                </select>
              </div>

              <div>
                <label className="block text-zinc-400 text-xs font-semibold mb-1">Motivo / Detalhes (Opcional)</label>
                <input 
                  type="text" 
                  value={justificativaInput} 
                  onChange={(e) => setJustificativaInput(e.target.value)}
                  placeholder="Ex: Gripe forte, Atestado de 2 dias..."
                  className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2.5 text-xs text-white" 
                />
              </div>

              <div className="flex justify-between items-center pt-3 border-t border-zinc-800">
                <button 
                  type="button" 
                  onClick={removerPresencaDoDia}
                  className="text-red-500 hover:text-red-400 text-xs font-bold"
                >
                  Limpar Dia
                </button>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setModalAcaoDia(false)} className="px-3 py-1.5 bg-zinc-800 text-zinc-300 rounded-lg text-xs font-bold">Cancelar</button>
                  <button type="button" onClick={salvarPresencaNoDia} className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold">Salvar</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CONVERTER LEAD EM ALUNO */}
      {leadParaConverter && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 z-[99999] overflow-y-auto">
          <div className="bg-[#141416] border border-zinc-800 p-5 sm:p-7 rounded-2xl w-full max-w-2xl shadow-2xl my-auto text-left relative max-h-[92vh] flex flex-col">
            {/* Header */}
            <div className="flex items-start justify-between pb-4 border-b border-zinc-800 shrink-0">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[11px] font-bold uppercase tracking-wider mb-1.5">
                  🎓 Efetivar Matrícula Oficial
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-white">Matricular {leadParaConverter.nome}</h3>
                <p className="text-zinc-400 text-xs mt-0.5">
                  Aula Experimental agendada em: <strong className="text-zinc-300">{leadParaConverter.data} às {leadParaConverter.horario}</strong>. Preencha todos os dados cadastrais para transferir o lead para a lista oficial de alunos ativos.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLeadParaConverter(null)}
                className="text-zinc-400 hover:text-white p-1 rounded-lg hover:bg-zinc-800 transition text-lg"
              >
                ✕
              </button>
            </div>

            {/* Form */}
            <form onSubmit={converterLeadEmAluno} className="space-y-4 pt-4 overflow-y-auto pr-1 flex-1">
              {/* Seção 1: Dados Pessoais */}
              <div>
                <h4 className="text-[12px] font-bold text-zinc-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <span>👤 Dados Pessoais & Contato</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-zinc-300 text-xs font-semibold mb-1">Nome Completo *</label>
                    <input
                      type="text"
                      required
                      value={formMatricula.nome}
                      onChange={(e) => setFormMatricula({ ...formMatricula, nome: e.target.value })}
                      className="w-full bg-[#1A1A1E] border border-zinc-700 focus:border-emerald-500 rounded-lg p-2.5 text-xs text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-300 text-xs font-semibold mb-1">WhatsApp / Telefone *</label>
                    <input
                      type="text"
                      required
                      value={formMatricula.telefone}
                      onChange={(e) => setFormMatricula({ ...formMatricula, telefone: e.target.value })}
                      placeholder="(69) 99999-9999"
                      className="w-full bg-[#1A1A1E] border border-zinc-700 focus:border-emerald-500 rounded-lg p-2.5 text-xs text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-300 text-xs font-semibold mb-1">CPF *</label>
                    <input
                      type="text"
                      required
                      value={formMatricula.cpf}
                      onChange={(e) => {
                        const formatted = formatarCpfInput(e.target.value);
                        setFormMatricula(prev => ({
                          ...prev,
                          cpf: formatted,
                          senha: prev.senha === prev.cpf.replace(/\D/g, '').slice(0, 6) ? formatted.replace(/\D/g, '').slice(0, 6) : prev.senha
                        }));
                      }}
                      placeholder="000.000.000-00"
                      className="w-full bg-[#1A1A1E] border border-zinc-700 focus:border-emerald-500 rounded-lg p-2.5 text-xs text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-300 text-xs font-semibold mb-1">E-mail (Opcional)</label>
                    <input
                      type="email"
                      value={formMatricula.email}
                      onChange={(e) => setFormMatricula({ ...formMatricula, email: e.target.value })}
                      placeholder="aluno@email.com"
                      className="w-full bg-[#1A1A1E] border border-zinc-700 focus:border-emerald-500 rounded-lg p-2.5 text-xs text-white outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Seção 2: Modalidade & Graduação */}
              <div className="pt-2 border-t border-zinc-800/80">
                <h4 className="text-[12px] font-bold text-zinc-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <span>🥊 Modalidade & Nível / Graduação</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-zinc-300 text-xs font-semibold mb-1">Modalidade *</label>
                    <select
                      value={formMatricula.modalidade}
                      onChange={(e) => setFormMatricula({ ...formMatricula, modalidade: e.target.value })}
                      className="w-full bg-[#1A1A1E] border border-zinc-700 focus:border-emerald-500 rounded-lg p-2.5 text-xs text-white outline-none"
                    >
                      <option value="Muay Thai">Muay Thai</option>
                      <option value="Jiu-Jitsu">Jiu-Jitsu</option>
                      <option value="Boxe">Boxe</option>
                      <option value="MMA">MMA</option>
                      <option value="Judô">Judô</option>
                      <option value="Taekwondo">Taekwondo</option>
                      <option value="Cross Fight">Cross Fight</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-zinc-300 text-xs font-semibold mb-1">Graduação / Faixa / Prajied</label>
                    <input
                      type="text"
                      value={formMatricula.graduacao}
                      onChange={(e) => setFormMatricula({ ...formMatricula, graduacao: e.target.value, prajied: e.target.value })}
                      placeholder="Ex: Branco, Ponta Vermelha, Azul..."
                      className="w-full bg-[#1A1A1E] border border-zinc-700 focus:border-emerald-500 rounded-lg p-2.5 text-xs text-white outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Seção 3: Plano & Financeiro */}
              <div className="pt-2 border-t border-zinc-800/80">
                <h4 className="text-[12px] font-bold text-zinc-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <span>💳 Plano, Valores & Vencimento</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-zinc-300 text-xs font-semibold mb-1">Plano Escolhido *</label>
                    <select
                      value={formMatricula.plano}
                      onChange={(e) => handlePlanoMatriculaChange(e.target.value)}
                      className="w-full bg-[#1A1A1E] border border-zinc-700 focus:border-emerald-500 rounded-lg p-2.5 text-xs text-white outline-none"
                    >
                      <option value="2x na semana">2x na semana (R$ 130/mês)</option>
                      <option value="3x na semana">3x na semana (R$ 160/mês)</option>
                      <option value="5x na semana">5x na semana (R$ 200/mês)</option>
                      <option value="MMA (2x na semana)">🔥 MMA - 2x na semana (Ter/Qui 21h - R$ 250/mês)</option>
                      <option value="Todos os Horários">Todos os Horários (R$ 280/mês)</option>
                      <option value="Diária">Diária Avulsa (R$ 40/treino)</option>
                      <option value="Wellhub">Wellhub / Gympass</option>
                      <option value="TotalPass">TotalPass</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-zinc-300 text-xs font-semibold mb-1">Valor da Mensalidade (R$) *</label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={formMatricula.valorMensalidade}
                      onChange={(e) => setFormMatricula({ ...formMatricula, valorMensalidade: e.target.value })}
                      className="w-full bg-[#1A1A1E] border border-zinc-700 focus:border-emerald-500 rounded-lg p-2.5 text-xs text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-300 text-xs font-semibold mb-1">Data de Adesão / Início *</label>
                    <input
                      type="date"
                      required
                      value={formMatricula.dataAdesao}
                      onChange={(e) => setFormMatricula({ ...formMatricula, dataAdesao: e.target.value })}
                      className="w-full bg-[#1A1A1E] border border-zinc-700 focus:border-emerald-500 rounded-lg p-2.5 text-xs text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-300 text-xs font-semibold mb-1">1º Vencimento da Fatura</label>
                    <input
                      type="date"
                      value={formMatricula.dataVencimento}
                      onChange={(e) => setFormMatricula({ ...formMatricula, dataVencimento: e.target.value })}
                      className="w-full bg-[#1A1A1E] border border-zinc-700 focus:border-emerald-500 rounded-lg p-2.5 text-xs text-white outline-none"
                    />
                  </div>
                </div>

                <div className="mt-3 bg-zinc-900/60 border border-zinc-800 rounded-lg p-3">
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formMatricula.isBolsista}
                      onChange={(e) => setFormMatricula({ ...formMatricula, isBolsista: e.target.checked })}
                      className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 bg-zinc-800 border-zinc-700"
                    />
                    <div>
                      <span className="text-xs font-bold text-white block">Aluno Bolsista / Atleta</span>
                      <span className="text-[11px] text-zinc-400 block">Isenta de faturas automáticas e notificações de inadimplência.</span>
                    </div>
                  </label>
                </div>
              </div>

              {/* Seção 4: Acesso ao Portal & Observação */}
              <div className="pt-2 border-t border-zinc-800/80">
                <h4 className="text-[12px] font-bold text-zinc-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <span>🔐 Acesso ao Portal do Aluno & Notas</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-zinc-300 text-xs font-semibold mb-1">Senha Inicial do Aluno *</label>
                    <input
                      type="text"
                      required
                      value={formMatricula.senha}
                      onChange={(e) => setFormMatricula({ ...formMatricula, senha: e.target.value })}
                      placeholder="Ex: 123456"
                      className="w-full bg-[#1A1A1E] border border-zinc-700 focus:border-emerald-500 rounded-lg p-2.5 text-xs text-white outline-none font-mono"
                    />
                    <span className="text-[10px] text-zinc-500 mt-1 block">O aluno poderá alterar a senha após o primeiro login no app.</span>
                  </div>
                  <div>
                    <label className="block text-zinc-300 text-xs font-semibold mb-1">Observações Adicionais</label>
                    <input
                      type="text"
                      value={formMatricula.observacao}
                      onChange={(e) => setFormMatricula({ ...formMatricula, observacao: e.target.value })}
                      placeholder="Ex: Restrições médicas, professor responsável..."
                      className="w-full bg-[#1A1A1E] border border-zinc-700 focus:border-emerald-500 rounded-lg p-2.5 text-xs text-white outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Footer buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-zinc-800 shrink-0">
                <button
                  type="button"
                  onClick={() => setLeadParaConverter(null)}
                  disabled={salvandoMatricula}
                  className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs font-bold transition disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvandoMatricula}
                  className="px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white rounded-xl text-xs font-bold transition shadow-lg shadow-emerald-950/50 flex items-center gap-2 disabled:opacity-50"
                >
                  {salvandoMatricula ? (
                    <>
                      <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin inline-block"></span>
                      <span>Salvando Matrícula...</span>
                    </>
                  ) : (
                    <>
                      <span>🎓 Concluir Matrícula</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL LANÇAR ALUNO NO DIA DO CALENDÁRIO GERAL (EM LOTE COM TABELA COMPLETA OU INDIVIDUAL) */}
      {modalLancarDia && (() => {
        const registrosDoDiaMap = new Map<string, any>();
        const listaDiaAtual = frequenciaGeral?.mapaDias?.[diaSelecionadoGeral]?.alunos || [];
        listaDiaAtual.forEach((item: any) => {
          if (item.alunoId) registrosDoDiaMap.set(item.alunoId, item);
        });

        const alunosTabelaDiaFiltrados = alunos.filter((a) => {
          const termo = buscaLancarDia.trim().toLowerCase();
          const bateBusca =
            !termo ||
            (a.nome && a.nome.toLowerCase().includes(termo)) ||
            (a.cpf && a.cpf.toLowerCase().includes(termo));
          if (!bateBusca) return false;

          if (filtroPlanoLancarDia !== 'TODOS') {
            if (filtroPlanoLancarDia === 'BOLSISTA' && !a.is_bolsista) return false;
            if (filtroPlanoLancarDia === 'CONVENIO_DIARIA' && !isDiariaOuConvenio(a.plano)) return false;
            if (
              filtroPlanoLancarDia !== 'BOLSISTA' &&
              filtroPlanoLancarDia !== 'CONVENIO_DIARIA' &&
              (a.plano || '') !== filtroPlanoLancarDia
            ) {
              return false;
            }
          }

          if (apenasNaoLancadosDia && registrosDoDiaMap.has(a.id)) {
            return false;
          }

          return true;
        });

        const todosFiltradosMarcados =
          alunosTabelaDiaFiltrados.length > 0 &&
          alunosTabelaDiaFiltrados.every((a) => alunosSelecionadosDia.includes(a.id));

        return (
          <div className="fixed inset-0 bg-black/85 flex items-center justify-center p-3 sm:p-5 z-[999999] overflow-y-auto">
            <div
              className={`bg-[#141416] border border-zinc-800 p-5 sm:p-6 rounded-2xl w-full shadow-2xl my-6 transition-all ${
                modoLancarDia === 'LOTE' ? 'max-w-4xl' : 'max-w-md'
              }`}
            >
              {/* CABEÇALHO DO MODAL + SELETOR DE MODO (EM LOTE vs INDIVIDUAL) */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-800 mb-4">
                <div>
                  <h3 className="text-lg sm:text-xl font-black text-white flex items-center gap-2">
                    <span>Lançar Presença na Turma</span>
                    {modoLancarDia === 'LOTE' && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 uppercase">
                        Modo Tabela em Lote
                      </span>
                    )}
                  </h3>
                  <div className="flex flex-wrap items-center gap-2 mt-1">
                    <span className="text-xs text-zinc-400">Data:</span>
                    <input
                      type="date"
                      value={diaSelecionadoGeral}
                      onChange={(e) => {
                        if (e.target.value) setDiaSelecionadoGeral(e.target.value);
                      }}
                      className="bg-[#1A1A1E] border border-red-500/50 rounded-lg px-2.5 py-1 text-xs font-bold text-red-400 focus:outline-none focus:border-red-500"
                    />
                    <span className="text-xs text-zinc-300 font-semibold">
                      ({new Date(diaSelecionadoGeral + 'T12:00:00').toLocaleDateString('pt-BR', {
                        weekday: 'long',
                        day: '2-digit',
                        month: 'long',
                        year: 'numeric',
                      })})
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <div className="flex bg-[#1A1A1E] p-1 rounded-xl border border-zinc-800">
                    <button
                      type="button"
                      onClick={() => setModoLancarDia('LOTE')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-black transition ${
                        modoLancarDia === 'LOTE'
                          ? 'bg-emerald-600 text-white shadow'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      📋 Em Lote (Tabela)
                    </button>
                    <button
                      type="button"
                      onClick={() => setModoLancarDia('INDIVIDUAL')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                        modoLancarDia === 'INDIVIDUAL'
                          ? 'bg-red-600 text-white shadow'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      👤 Individual (1 Aluno)
                    </button>
                  </div>

                  <button
                    onClick={() => setModalLancarDia(false)}
                    className="text-zinc-500 hover:text-white text-lg font-bold px-2"
                  >
                    ✕
                  </button>
                </div>
              </div>

              {/* MODO 1: TABELA COMPLETA PARA LANÇAR NOVOS ALUNOS PRESENTES EM LOTE */}
              {modoLancarDia === 'LOTE' ? (
                <div className="space-y-4">
                  {/* CONFIGURAÇÃO DE STATUS E OBSERVAÇÃO DO LOTE */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#1A1A1E]/80 border border-zinc-800 rounded-xl p-3.5">
                    <div>
                      <label className="block text-zinc-300 text-xs font-bold mb-1">
                        Status da Presença para os Selecionados
                      </label>
                      <select
                        value={statusLancarDia}
                        onChange={(e) => setStatusLancarDia(e.target.value)}
                        className="w-full bg-[#141416] border border-zinc-700 rounded-lg p-2.5 text-xs text-white font-bold"
                      >
                        <option value="PRESENTE">🟢 PRESENTE (Treinou normalmente)</option>
                        <option value="DOENCA">🔵 FALTA POR DOENÇA (Com atestado)</option>
                        <option value="FALTA">🔴 FALTA NÃO JUSTIFICADA</option>
                        <option value="JUSTIFICADO">ℹ️ OUTRA JUSTIFICATIVA (Trabalho/Viagem)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-zinc-300 text-xs font-bold mb-1">
                        Observação / Justificativa (Opcional)
                      </label>
                      <input
                        type="text"
                        value={justificativaLancarDia}
                        onChange={(e) => setJustificativaLancarDia(e.target.value)}
                        placeholder="Ex: Turma das 19h30, Treino coletivo, Atestado..."
                        className="w-full bg-[#141416] border border-zinc-700 rounded-lg p-2.5 text-xs text-white"
                      />
                    </div>
                  </div>

                  {/* BARRA DE BUSCA, FILTROS E SELEÇÃO EM MASSA */}
                  <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-2.5">
                    <div className="flex flex-wrap items-center gap-2 flex-1">
                      <input
                        type="text"
                        value={buscaLancarDia}
                        onChange={(e) => setBuscaLancarDia(e.target.value)}
                        placeholder="🔍 Buscar aluno por nome ou CPF..."
                        className="flex-1 min-w-[200px] bg-[#1A1A1E] border border-zinc-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-red-500"
                      />

                      <select
                        value={filtroPlanoLancarDia}
                        onChange={(e) => setFiltroPlanoLancarDia(e.target.value)}
                        className="bg-[#1A1A1E] border border-zinc-700 rounded-lg px-2.5 py-2 text-xs text-zinc-200 font-semibold"
                      >
                        <option value="TODOS">Todos os Planos ({alunos.length})</option>
                        <option value="2x na semana">2x na semana</option>
                        <option value="3x na semana">3x na semana</option>
                        <option value="5x na semana">5x na semana</option>
                        <option value="MMA (2x na semana)">🔥 MMA (2x na semana - R$ 250)</option>
                        <option value="Todos os Horários">Todos os Horários</option>
                        <option value="CONVENIO_DIARIA">Wellhub / TotalPass / Diária</option>
                        <option value="BOLSISTA">Alunos Bolsistas</option>
                      </select>

                      <label className="flex items-center gap-1.5 text-xs text-zinc-300 bg-[#1A1A1E] border border-zinc-800 px-2.5 py-2 rounded-lg cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={apenasNaoLancadosDia}
                          onChange={(e) => setApenasNaoLancadosDia(e.target.checked)}
                          className="rounded bg-zinc-800 border-zinc-700 text-red-600"
                        />
                        <span>Ocultar já lançados no dia</span>
                      </label>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (todosFiltradosMarcados) {
                            const idsFiltrados = new Set(alunosTabelaDiaFiltrados.map((a) => a.id));
                            setAlunosSelecionadosDia((prev) => prev.filter((id) => !idsFiltrados.has(id)));
                          } else {
                            const novos = new Set([
                              ...alunosSelecionadosDia,
                              ...alunosTabelaDiaFiltrados.map((a) => a.id),
                            ]);
                            setAlunosSelecionadosDia(Array.from(novos));
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold transition whitespace-nowrap"
                      >
                        {todosFiltradosMarcados
                          ? 'Desmarcar Filtrados'
                          : `☑️ Selecionar Todos (${alunosTabelaDiaFiltrados.length})`}
                      </button>

                      {alunosSelecionadosDia.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setAlunosSelecionadosDia([])}
                          className="px-2.5 py-1.5 rounded-lg bg-red-950/60 hover:bg-red-900 text-red-300 text-xs font-bold transition"
                        >
                          Limpar ({alunosSelecionadosDia.length})
                        </button>
                      )}
                    </div>
                  </div>

                  {/* TABELA COMPLETA DE ALUNOS */}
                  <div className="border border-zinc-800 rounded-xl overflow-hidden bg-[#101012]">
                    <div className="max-h-[360px] overflow-y-auto boru-scrollbar">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#1A1A1E] text-zinc-400 uppercase text-[10px] tracking-wider sticky top-0 z-10 border-b border-zinc-800">
                          <tr>
                            <th className="p-3 w-10 text-center">
                              <input
                                type="checkbox"
                                checked={todosFiltradosMarcados}
                                onChange={() => {
                                  if (todosFiltradosMarcados) {
                                    const idsFiltrados = new Set(alunosTabelaDiaFiltrados.map((a) => a.id));
                                    setAlunosSelecionadosDia((prev) => prev.filter((id) => !idsFiltrados.has(id)));
                                  } else {
                                    const novos = new Set([
                                      ...alunosSelecionadosDia,
                                      ...alunosTabelaDiaFiltrados.map((a) => a.id),
                                    ]);
                                    setAlunosSelecionadosDia(Array.from(novos));
                                  }
                                }}
                                className="rounded bg-zinc-800 border-zinc-700 text-red-600"
                              />
                            </th>
                            <th className="p-3">Aluno</th>
                            <th className="p-3">Plano</th>
                            <th className="p-3">Graduação</th>
                            <th className="p-3">Status neste Dia</th>
                            <th className="p-3 text-right">1-Clique Rápido</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-800/60">
                          {alunosTabelaDiaFiltrados.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="p-8 text-center text-zinc-500">
                                Nenhum aluno encontrado para este filtro.
                              </td>
                            </tr>
                          ) : (
                            alunosTabelaDiaFiltrados.map((aluno) => {
                              const selecionado = alunosSelecionadosDia.includes(aluno.id);
                              const regHoje = registrosDoDiaMap.get(aluno.id);

                              return (
                                <tr
                                  key={aluno.id}
                                  onClick={() => {
                                    if (selecionado) {
                                      setAlunosSelecionadosDia((prev) => prev.filter((id) => id !== aluno.id));
                                    } else {
                                      setAlunosSelecionadosDia((prev) => [...prev, aluno.id]);
                                    }
                                  }}
                                  className={`cursor-pointer transition ${
                                    selecionado
                                      ? 'bg-emerald-950/30 hover:bg-emerald-950/40'
                                      : 'hover:bg-zinc-800/40'
                                  }`}
                                >
                                  <td className="p-3 text-center" onClick={(e) => e.stopPropagation()}>
                                    <input
                                      type="checkbox"
                                      checked={selecionado}
                                      onChange={(e) => {
                                        if (e.target.checked) {
                                          setAlunosSelecionadosDia((prev) => [...prev, aluno.id]);
                                        } else {
                                          setAlunosSelecionadosDia((prev) => prev.filter((id) => id !== aluno.id));
                                        }
                                      }}
                                      className="rounded bg-zinc-800 border-zinc-700 text-emerald-500"
                                    />
                                  </td>
                                  <td className="p-3">
                                    <div className="font-bold text-white flex items-center gap-1.5">
                                      <span>{aluno.nome}</span>
                                      {aluno.is_bolsista && (
                                        <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                                          BOLSISTA
                                        </span>
                                      )}
                                    </div>
                                    <span className="text-[10px] text-zinc-500">CPF: {aluno.cpf}</span>
                                  </td>
                                  <td className="p-3 text-zinc-300 font-medium">{aluno.plano || '2x na semana'}</td>
                                  <td className="p-3 text-zinc-400">{aluno.prajied || 'Branco'}</td>
                                  <td className="p-3">
                                    {regHoje ? (
                                      <span
                                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                          regHoje.status === 'PRESENTE'
                                            ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                                            : regHoje.status === 'DOENCA'
                                              ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                                              : 'bg-red-500/20 text-red-400 border border-red-500/30'
                                        }`}
                                      >
                                        ✓ Já lançado ({regHoje.status})
                                      </span>
                                    ) : (
                                      <span className="text-[10px] text-zinc-500 italic">Sem registro no dia</span>
                                    )}
                                  </td>
                                  <td className="p-3 text-right" onClick={(e) => e.stopPropagation()}>
                                    <div className="inline-flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => handleLancarAlunoRapidoNaTabela(aluno.id, 'PRESENTE')}
                                        className="px-2.5 py-1 rounded bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/30 text-[10px] font-black transition"
                                        title="Adicionar este aluno como Presente imediatamente"
                                      >
                                        + Presente
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleLancarAlunoRapidoNaTabela(aluno.id, 'FALTA')}
                                        className="px-2 py-1 rounded bg-red-600/20 hover:bg-red-600 text-red-300 hover:text-white border border-red-500/30 text-[10px] font-bold transition"
                                        title="Marcar Falta imediatamente"
                                      >
                                        ✗ Falta
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* RODAPÉ DO LOTE */}
                  <div className="flex flex-col sm:flex-row justify-between items-center gap-3 pt-3 border-t border-zinc-800">
                    <div className="text-xs text-zinc-400">
                      Selecionados para lançar em lote:{' '}
                      <strong className="text-emerald-400 text-sm">{alunosSelecionadosDia.length} aluno(s)</strong>
                    </div>

                    <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                      <button
                        type="button"
                        onClick={() => setModalLancarDia(false)}
                        className="px-4 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs font-bold transition"
                      >
                        Fechar
                      </button>
                      <button
                        type="button"
                        disabled={salvandoLoteDia || alunosSelecionadosDia.length === 0}
                        onClick={handleLancarPresencaLoteDiaGeral}
                        className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-xs font-black transition shadow-lg shadow-emerald-900/30 flex items-center gap-1.5"
                      >
                        <span>✅</span>
                        <span>
                          {salvandoLoteDia
                            ? 'Salvando Lote...'
                            : `Salvar Presença em Lote (${alunosSelecionadosDia.length} alunos)`}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                /* MODO 2: LANÇAMENTO INDIVIDUAL CLÁSSICO */
                <form onSubmit={handleLancarPresencaDiaGeral} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="block text-zinc-400 text-xs font-semibold">Selecione o Aluno</label>
                    <div className="relative">
                      <input
                        type="text"
                        value={buscaAlunoLancarIndividual}
                        onChange={(e) => setBuscaAlunoLancarIndividual(e.target.value)}
                        placeholder="🔍 Digite para pesquisar aluno por nome..."
                        className="w-full bg-[#141416] border border-zinc-700 focus:border-red-500 rounded-lg pl-3 pr-8 py-2 text-xs text-white placeholder-zinc-500 outline-none"
                      />
                      {buscaAlunoLancarIndividual && (
                        <button
                          type="button"
                          onClick={() => setBuscaAlunoLancarIndividual('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white text-xs"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                    {(() => {
                      const filtrados = alunos.filter((a) => {
                        if (!buscaAlunoLancarIndividual.trim()) return true;
                        const t = buscaAlunoLancarIndividual.trim().toLowerCase();
                        return a.nome.toLowerCase().includes(t) || (a.cpf && a.cpf.includes(t));
                      });
                      return (
                        <select
                          required
                          value={alunoLancarDia}
                          onChange={(e) => setAlunoLancarDia(e.target.value)}
                          className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2.5 text-xs text-white font-medium"
                        >
                          <option value="">-- Escolha um aluno ({filtrados.length} encontrados) --</option>
                          {filtrados.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.nome} ({a.plano || 'Geral'}) - Prajied {a.prajied || 'Branco'}
                            </option>
                          ))}
                        </select>
                      );
                    })()}
                  </div>

                  <div>
                    <label className="block text-zinc-400 text-xs font-semibold mb-1">Status da Presença</label>
                    <select
                      value={statusLancarDia}
                      onChange={(e) => setStatusLancarDia(e.target.value)}
                      className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2.5 text-xs text-white font-medium"
                    >
                      <option value="PRESENTE">🟢 PRESENTE (Treinou normalmente)</option>
                      <option value="DOENCA">🔵 FALTA POR DOENÇA (Com atestado)</option>
                      <option value="FALTA">🔴 FALTA NÃO JUSTIFICADA</option>
                      <option value="JUSTIFICADO">ℹ️ OUTRA JUSTIFICATIVA (Trabalho/Viagem)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-zinc-400 text-xs font-semibold mb-1">
                      Observação / Justificativa (Opcional)
                    </label>
                    <input
                      type="text"
                      value={justificativaLancarDia}
                      onChange={(e) => setJustificativaLancarDia(e.target.value)}
                      placeholder="Ex: Treino das 18h, Atestado de 2 dias, etc."
                      className="w-full bg-[#1A1A1E] border border-zinc-700 rounded-lg p-2.5 text-xs text-white"
                    />
                  </div>

                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setModoLancarDia('LOTE')}
                      className="w-full py-2 rounded-lg bg-emerald-950/40 hover:bg-emerald-900/50 border border-emerald-500/30 text-emerald-300 text-xs font-bold transition"
                    >
                      📋 Quer selecionar vários alunos de uma vez? Abrir Tabela em Lote →
                    </button>
                  </div>

                  <div className="flex justify-end gap-2 pt-3 border-t border-zinc-800">
                    <button
                      type="button"
                      onClick={() => setModalLancarDia(false)}
                      className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg text-xs font-bold transition"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold transition"
                    >
                      Salvar Presença
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        );
      })()}


      {/* MODAL: VISÃO 360 DO ALUNO (FASE 1) */}
      {aluno360Id && (
        <Student360Modal
          studentId={aluno360Id}
          onClose={() => setAluno360Id(null)}
          onRefreshStudentList={carregarDashboard}
        />
      )}
    </div>
  );
}
