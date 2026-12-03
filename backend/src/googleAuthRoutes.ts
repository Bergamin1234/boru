import { Express, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import path from 'path';
import { readJsonStorageFile, writeJsonStorageFile } from './utils/sharedHelpers';

export interface GoogleCpfLink {
  googleSub: string;
  googleEmail: string;
  googleName: string;
  googlePicture?: string;
  cpf: string; // somente 11 dígitos
  entityType: 'ALUNO' | 'EQUIPE' | 'LEAD';
  entityId?: string;
  linkedAt: string;
  updatedAt: string;
}

interface GoogleLinksStorage {
  links: GoogleCpfLink[];
}

const DEFAULT_GOOGLE_CLIENT_ID =
  '609449698400-jvvt5i7j8iro7kj5glu2ioafr5teueaa.apps.googleusercontent.com';

const DATA_DIR = path.join(__dirname, '../data');
const GOOGLE_LINKS_FILE = path.join(DATA_DIR, 'google_cpf_links.json');

export function normalizeCpfDigits(cpf?: string | null): string {
  return String(cpf || '').replace(/\D/g, '');
}

export function formatCpfMaskedDisplay(cpfDigits: string): string {
  const c = normalizeCpfDigits(cpfDigits);
  if (c.length !== 11) return cpfDigits;
  return `${c.slice(0, 3)}.${c.slice(3, 6)}.${c.slice(6, 9)}-${c.slice(9, 11)}`;
}

export function maskEmailForPrivacy(email: string): string {
  const [user, domain] = String(email || '').split('@');
  if (!user || !domain) return '***@gmail.com';
  const visible = user.slice(0, Math.min(2, user.length));
  return `${visible}***@${domain}`;
}

/**
 * Validação real de CPF brasileiro (algoritmo módulo 11).
 * Bloqueia CPFs falsos ou sequências repetidas como 111.111.111-11.
 */
export function isValidBrazilianCpf(cpfInput?: string | null): boolean {
  const cpf = normalizeCpfDigits(cpfInput);
  if (cpf.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(cpf)) return false;

  let soma = 0;
  for (let i = 0; i < 9; i++) {
    soma += parseInt(cpf.charAt(i), 10) * (10 - i);
  }
  let resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  if (resto !== parseInt(cpf.charAt(9), 10)) return false;

  soma = 0;
  for (let i = 0; i < 10; i++) {
    soma += parseInt(cpf.charAt(i), 10) * (11 - i);
  }
  resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  return resto === parseInt(cpf.charAt(10), 10);
}

function loadGoogleLinks(): GoogleCpfLink[] {
  const raw = readJsonStorageFile<GoogleLinksStorage>(GOOGLE_LINKS_FILE, { links: [] });
  return Array.isArray(raw.links) ? raw.links : [];
}

function saveGoogleLinks(links: GoogleCpfLink[]): void {
  writeJsonStorageFile(GOOGLE_LINKS_FILE, { links });
}

interface VerifiedGoogleToken {
  sub: string;
  email: string;
  name: string;
  picture?: string;
  emailVerified: boolean;
}

async function verifyGoogleIdToken(credential: string): Promise<VerifiedGoogleToken> {
  if (!credential || typeof credential !== 'string') {
    throw new Error('Token do Google ausente.');
  }

  const response = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
  );

  if (!response.ok) {
    throw new Error('Token do Google inválido ou expirado. Tente entrar novamente.');
  }

  const data: any = await response.json();

  if (!data?.sub || !data?.email) {
    throw new Error('Não foi possível ler os dados da sua conta Google.');
  }

  const expectedClientId = (process.env.GOOGLE_CLIENT_ID || DEFAULT_GOOGLE_CLIENT_ID).trim();
  if (expectedClientId && data.aud !== expectedClientId) {
    throw new Error('Token do Google não pertence a este aplicativo.');
  }

  return {
    sub: String(data.sub),
    email: String(data.email).trim().toLowerCase(),
    name: String(data.name || data.email.split('@')[0]),
    picture: data.picture ? String(data.picture) : undefined,
    emailVerified: data.email_verified === 'true' || data.email_verified === true,
  };
}

async function findAlunoByCpf(prisma: PrismaClient, cpfDigits: string) {
  const formatted = formatCpfMaskedDisplay(cpfDigits);
  const direct = await prisma.aluno.findFirst({
    where: {
      OR: [{ cpf: cpfDigits }, { cpf: formatted }],
    },
    include: {
      mensalidades: { orderBy: { dataVencimento: 'desc' }, take: 5 },
      presencas: { orderBy: { data: 'desc' }, take: 30 },
    },
  });
  if (direct) return direct;

  // Fallback caso o CPF esteja salvo com formatação diferente
  const all = await prisma.aluno.findMany({
    where: { cpf: { not: null } },
    include: {
      mensalidades: { orderBy: { dataVencimento: 'desc' }, take: 5 },
      presencas: { orderBy: { data: 'desc' }, take: 30 },
    },
  });
  return all.find((a) => normalizeCpfDigits(a.cpf) === cpfDigits) || null;
}

async function findUsuarioByCpfOrEmail(
  prisma: PrismaClient,
  cpfDigits?: string,
  email?: string
) {
  if (email) {
    const byEmail = await prisma.usuario.findFirst({
      where: { email: { equals: email.trim().toLowerCase(), mode: 'insensitive' } },
    });
    if (byEmail) return byEmail;
  }
  if (cpfDigits) {
    const formatted = formatCpfMaskedDisplay(cpfDigits);
    const direct = await prisma.usuario.findFirst({
      where: { OR: [{ cpf: cpfDigits }, { cpf: formatted }] },
    });
    if (direct) return direct;
    const all = await prisma.usuario.findMany({ where: { cpf: { not: null } } });
    return all.find((u) => normalizeCpfDigits(u.cpf) === cpfDigits) || null;
  }
  return null;
}

export async function checkExperimentalAntiFraudByCpf(
  prisma: PrismaClient,
  cpfDigits: string,
  googleSub?: string
): Promise<{ blocked: boolean; reason?: string }> {
  const cleanCpf = normalizeCpfDigits(cpfDigits);
  if (!isValidBrazilianCpf(cleanCpf)) {
    return {
      blocked: true,
      reason: 'Informe um CPF válido (11 dígitos) para validação anti-fraude.',
    };
  }

  // 1. Verifica se já existe aluno matriculado com este CPF
  const existingAluno = await findAlunoByCpf(prisma, cleanCpf);
  if (existingAluno) {
    return {
      blocked: true,
      reason:
        'Este CPF já possui matrícula registrada no CT BORÜ. Acesse o Portal do Aluno ou fale com a recepção.',
    };
  }

  // 2. Verifica se o CPF já está vinculado a outra conta Google
  if (googleSub) {
    const links = loadGoogleLinks();
    const linkByCpf = links.find((l) => l.cpf === cleanCpf);
    if (linkByCpf && linkByCpf.googleSub !== googleSub) {
      return {
        blocked: true,
        reason: `Este CPF já está vinculado a outra conta Google (${maskEmailForPrivacy(
          linkByCpf.googleEmail
        )}). Por segurança, cada CPF permite apenas 1 conta Google.`,
      };
    }
  }

  // 3. Verifica se já existe aula experimental agendada ou realizada com este CPF
  const formatted = formatCpfMaskedDisplay(cleanCpf);
  const existingExp = await prisma.agendamentoExperimental.findFirst({
    where: {
      OR: [
        { observacao: { contains: cleanCpf } },
        { observacao: { contains: formatted } },
      ],
    },
  });

  if (existingExp) {
    return {
      blocked: true,
      reason:
        'Este CPF já possui uma aula experimental agendada ou realizada no CT BORÜ. Cada pessoa tem direito a 1 aula experimental gratuita — fale com a recepção no WhatsApp!',
    };
  }

  return { blocked: false };
}

export function registerGoogleAuthRoutes(app: Express, prisma: PrismaClient) {
  // 1. Retorna se o Login com Google está habilitado + Client ID público
  app.get('/api/auth/google/config', (_req: Request, res: Response) => {
    const clientId = (process.env.GOOGLE_CLIENT_ID || DEFAULT_GOOGLE_CLIENT_ID).trim();
    res.json({
      enabled: Boolean(clientId),
      clientId,
    });
  });

  // 2. Login com Google (Passo 1 — verifica token e checa se já há vínculo CPF ↔ Google)
  app.post('/api/auth/google', async (req: Request, res: Response) => {
    try {
      const { credential, mode = 'ALUNO' } = req.body || {};
      const profile = await verifyGoogleIdToken(credential);
      const links = loadGoogleLinks();

      const existingLinkBySub = links.find((l) => l.googleSub === profile.sub);

      // Caso A: Conta Google já está vinculada a um CPF!
      if (existingLinkBySub) {
        if (mode === 'ALUNO') {
          const aluno = await findAlunoByCpf(prisma, existingLinkBySub.cpf);
          if (!aluno) {
            return res.status(404).json({
              erro: 'Sua conta Google está vinculada a um CPF que ainda não possui matrícula ativa de aluno. Procure a recepção ou agende sua aula experimental.',
              cpfVinculado: formatCpfMaskedDisplay(existingLinkBySub.cpf),
            });
          }
          return res.json({
            ok: true,
            aluno,
            cpfVinculado: formatCpfMaskedDisplay(existingLinkBySub.cpf),
            googleEmail: profile.email,
          });
        }

        if (mode === 'EQUIPE') {
          const usuario = await findUsuarioByCpfOrEmail(
            prisma,
            existingLinkBySub.cpf,
            profile.email
          );
          if (!usuario) {
            return res.status(403).json({
              erro: 'Esta conta Google não está vinculada a um perfil de Professor, Atendimento ou Administrador.',
            });
          }
          return res.json({
            ok: true,
            usuario: {
              id: usuario.id,
              nome: usuario.nome,
              email: usuario.email,
              cpf: usuario.cpf,
              cargo: usuario.cargo,
              is_dev: usuario.is_dev,
              prajied: usuario.prajied || usuario.graduacao,
              modalidade: usuario.modalidade,
              fotoPerfilUrl: usuario.fotoPerfilUrl || profile.picture,
            },
          });
        }

        if (mode === 'AGENDAR') {
          const check = await checkExperimentalAntiFraudByCpf(
            prisma,
            existingLinkBySub.cpf,
            profile.sub
          );
          if (check.blocked) {
            return res.status(409).json({ erro: check.reason });
          }
          return res.json({
            ok: true,
            cpfVinculado: formatCpfMaskedDisplay(existingLinkBySub.cpf),
            googleProfile: profile,
          });
        }
      }

      // Caso B: Ainda não tem vínculo em google_cpf_links.json — tenta match automático por e-mail cadastrado
      if (mode === 'EQUIPE') {
        const usuarioByEmail = await findUsuarioByCpfOrEmail(prisma, undefined, profile.email);
        if (usuarioByEmail) {
          const cpfUser = normalizeCpfDigits(usuarioByEmail.cpf);
          if (cpfUser.length === 11) {
            const conflictCpf = links.find(
              (l) => l.cpf === cpfUser && l.googleSub !== profile.sub
            );
            if (conflictCpf) {
              return res.status(409).json({
                erro: `O CPF deste cadastro já está vinculado a outra conta Google (${maskEmailForPrivacy(
                  conflictCpf.googleEmail
                )}).`,
              });
            }
            links.push({
              googleSub: profile.sub,
              googleEmail: profile.email,
              googleName: profile.name,
              googlePicture: profile.picture,
              cpf: cpfUser,
              entityType: 'EQUIPE',
              entityId: usuarioByEmail.id,
              linkedAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            });
            saveGoogleLinks(links);
          }

          return res.json({
            ok: true,
            usuario: {
              id: usuarioByEmail.id,
              nome: usuarioByEmail.nome,
              email: usuarioByEmail.email,
              cpf: usuarioByEmail.cpf,
              cargo: usuarioByEmail.cargo,
              is_dev: usuarioByEmail.is_dev,
              prajied: usuarioByEmail.prajied || usuarioByEmail.graduacao,
              modalidade: usuarioByEmail.modalidade,
              fotoPerfilUrl: usuarioByEmail.fotoPerfilUrl || profile.picture,
            },
          });
        }
      }

      if (mode === 'ALUNO') {
        const alunoByEmail = await prisma.aluno.findFirst({
          where: { email: { equals: profile.email, mode: 'insensitive' } },
          include: {
            mensalidades: { orderBy: { dataVencimento: 'desc' }, take: 5 },
            presencas: { orderBy: { data: 'desc' }, take: 30 },
          },
        });
        if (alunoByEmail && isValidBrazilianCpf(alunoByEmail.cpf)) {
          const cpfDigits = normalizeCpfDigits(alunoByEmail.cpf);
          const conflictCpf = links.find(
            (l) => l.cpf === cpfDigits && l.googleSub !== profile.sub
          );
          if (conflictCpf) {
            return res.status(409).json({
              erro: `Este CPF já está vinculado a outra conta Google (${maskEmailForPrivacy(
                conflictCpf.googleEmail
              )}). Por segurança, cada CPF permite apenas 1 conta Google.`,
            });
          }

          links.push({
            googleSub: profile.sub,
            googleEmail: profile.email,
            googleName: profile.name,
            googlePicture: profile.picture,
            cpf: cpfDigits,
            entityType: 'ALUNO',
            entityId: alunoByEmail.id,
            linkedAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
          saveGoogleLinks(links);

          return res.json({
            ok: true,
            aluno: alunoByEmail,
            cpfVinculado: formatCpfMaskedDisplay(cpfDigits),
            googleEmail: profile.email,
          });
        }
      }

      // Caso C: Primeira vez com Google -> exige validação e vínculo único do CPF
      return res.json({
        requiresCpfBinding: true,
        googleProfile: {
          email: profile.email,
          name: profile.name,
          picture: profile.picture,
        },
        mensagem:
          'Para sua segurança e proteção contra cadastros duplicados, informe seu CPF para vincular permanentemente à sua conta Google.',
      });
    } catch (error: any) {
      console.error('Erro no login com Google:', error);
      res.status(401).json({
        erro: error?.message || 'Não foi possível autenticar com o Google.',
      });
    }
  });

  // 3. Vincular CPF ↔ Conta Google (Trava Anti-Fraude 1-para-1)
  app.post('/api/auth/google/vincular-cpf', async (req: Request, res: Response) => {
    try {
      const { credential, cpf, mode = 'ALUNO' } = req.body || {};
      const profile = await verifyGoogleIdToken(credential);
      const cpfDigits = normalizeCpfDigits(cpf);

      if (!isValidBrazilianCpf(cpfDigits)) {
        return res.status(400).json({
          erro: 'CPF inválido. Verifique os 11 dígitos informados e tente novamente.',
        });
      }

      const links = loadGoogleLinks();

      // TRAVA ANTI-FRAUDE #1: Este CPF já está vinculado a OUTRA conta Google?
      const existingByCpf = links.find((l) => l.cpf === cpfDigits);
      if (existingByCpf && existingByCpf.googleSub !== profile.sub) {
        return res.status(409).json({
          erro: `Bloqueio de segurança: este CPF já está vinculado a outra conta Google (${maskEmailForPrivacy(
            existingByCpf.googleEmail
          )}). Não é permitido vincular o mesmo CPF a múltiplas contas Google. Entre com sua conta original ou procure a recepção do CT BORÜ.`,
        });
      }

      // TRAVA ANTI-FRAUDE #2: Esta conta Google já está vinculada a OUTRO CPF?
      const existingBySub = links.find((l) => l.googleSub === profile.sub);
      if (existingBySub && existingBySub.cpf !== cpfDigits) {
        return res.status(409).json({
          erro: 'Esta conta Google já está vinculada a outro CPF cadastrado no sistema.',
        });
      }

      if (mode === 'ALUNO') {
        const aluno = await findAlunoByCpf(prisma, cpfDigits);
        if (!aluno) {
          return res.status(404).json({
            erro: 'CPF não encontrado na base de alunos matriculados. Caso ainda não seja aluno, agende sua aula experimental ou peça à recepção para concluir sua matrícula.',
          });
        }

        if (!existingBySub) {
          links.push({
            googleSub: profile.sub,
            googleEmail: profile.email,
            googleName: profile.name,
            googlePicture: profile.picture,
            cpf: cpfDigits,
            entityType: 'ALUNO',
            entityId: aluno.id,
            linkedAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
          saveGoogleLinks(links);
        }

        // Atualiza e-mail do aluno caso esteja vazio
        if (!aluno.email && profile.email) {
          await prisma.aluno
            .update({ where: { id: aluno.id }, data: { email: profile.email } })
            .catch(() => {});
        }

        return res.json({
          ok: true,
          aluno,
          cpfVinculado: formatCpfMaskedDisplay(cpfDigits),
          mensagem: 'CPF vinculado à sua conta Google com sucesso! Nos próximos acessos você entra em 1 clique.',
        });
      }

      if (mode === 'EQUIPE') {
        const usuario = await findUsuarioByCpfOrEmail(prisma, cpfDigits, profile.email);
        if (!usuario) {
          return res.status(404).json({
            erro: 'CPF não encontrado na equipe cadastrada (Professor, Atendimento ou Administrador).',
          });
        }

        if (!existingBySub) {
          links.push({
            googleSub: profile.sub,
            googleEmail: profile.email,
            googleName: profile.name,
            googlePicture: profile.picture,
            cpf: cpfDigits,
            entityType: 'EQUIPE',
            entityId: usuario.id,
            linkedAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
          saveGoogleLinks(links);
        }

        return res.json({
          ok: true,
          usuario: {
            id: usuario.id,
            nome: usuario.nome,
            email: usuario.email,
            cpf: usuario.cpf,
            cargo: usuario.cargo,
            is_dev: usuario.is_dev,
            prajied: usuario.prajied || usuario.graduacao,
            modalidade: usuario.modalidade,
            fotoPerfilUrl: usuario.fotoPerfilUrl || profile.picture,
          },
          mensagem: 'Conta Google vinculada ao seu CPF da equipe com sucesso!',
        });
      }

      if (mode === 'AGENDAR') {
        const check = await checkExperimentalAntiFraudByCpf(prisma, cpfDigits, profile.sub);
        if (check.blocked) {
          return res.status(409).json({ erro: check.reason });
        }

        if (!existingBySub) {
          links.push({
            googleSub: profile.sub,
            googleEmail: profile.email,
            googleName: profile.name,
            googlePicture: profile.picture,
            cpf: cpfDigits,
            entityType: 'LEAD',
            linkedAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
          saveGoogleLinks(links);
        }

        return res.json({
          ok: true,
          cpfVinculado: formatCpfMaskedDisplay(cpfDigits),
          googleProfile: profile,
        });
      }

      return res.status(400).json({ erro: 'Modo de autenticação inválido.' });
    } catch (error: any) {
      console.error('Erro ao vincular CPF com Google:', error);
      res.status(400).json({
        erro: error?.message || 'Erro ao vincular CPF à conta Google.',
      });
    }
  });
}
