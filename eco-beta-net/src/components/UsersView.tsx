import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  Mail,
  Phone,
  Plus,
  Search,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { EcoUser, UserStatus } from '../types';
import { formatNumber, formatPoints } from '../utils/format';

interface UsersViewProps {
  users: EcoUser[];
  selectedUserId: string;
  onSelectUser: (userId: string) => void;
  onUpdateUser: (user: EcoUser) => Promise<void>;
  onCreateUser: (payload: {
    name: string;
    phone: string;
    email?: string;
    nif?: string;
  }) => Promise<{ user: EcoUser; accessCode: string } | null>;
  onNotify: (message: string) => void;
}

export const UsersView: React.FC<UsersViewProps> = ({
  users,
  selectedUserId,
  onSelectUser,
  onUpdateUser,
  onCreateUser,
  onNotify,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Todos' | UserStatus>('Todos');

  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editNif, setEditNif] = useState('');
  const [editRole, setEditRole] = useState('');

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newNif, setNewNif] = useState('');
  const [newPhone, setNewPhone] = useState('+244 9');
  const [newEmail, setNewEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [createdCredential, setCreatedCredential] = useState<{
    name: string;
    phone: string;
    accessCode: string;
  } | null>(null);

  const filteredUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return users.filter((u) => {
      const matchesStatus = statusFilter === 'Todos' || u.status === statusFilter;
      const matchesQuery =
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.nif.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [users, searchTerm, statusFilter]);

  const selectedUser =
    users.find((u) => u.id === selectedUserId) ??
    filteredUsers[0] ??
    users[0];

  const startEditing = () => {
    if (!selectedUser) return;
    setEditName(selectedUser.name);
    setEditEmail(selectedUser.email);
    setEditPhone(selectedUser.phone);
    setEditNif(selectedUser.nif);
    setEditRole(selectedUser.roleLabel);
    setIsEditing(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    const updated: EcoUser = {
      ...selectedUser,
      name: editName.trim().toUpperCase() || selectedUser.name,
      email: editEmail.trim(),
      phone: editPhone.trim() || selectedUser.phone,
      nif: editNif.trim().toUpperCase(),
      roleLabel: editRole.trim() || selectedUser.roleLabel,
    };
    await onUpdateUser(updated);
    setIsEditing(false);
    onNotify(`Ficha de ${updated.name} atualizada com sucesso.`);
  };

  const handleToggleSuspend = async () => {
    if (!selectedUser) return;
    const nextStatus: UserStatus =
      selectedUser.status === 'Ativo' ? 'Suspenso' : 'Ativo';
    await onUpdateUser({ ...selectedUser, status: nextStatus });
    onNotify(
      nextStatus === 'Suspenso'
        ? `Conta de ${selectedUser.name} suspensa.`
        : `Conta de ${selectedUser.name} reativada.`
    );
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newPhone.trim()) return;
    setSubmitting(true);
    try {
      const result = await onCreateUser({
        name: newName.trim(),
        phone: newPhone.trim(),
        email: newEmail.trim() || undefined,
        nif: newNif.trim() || undefined,
      });
      if (!result) return;
      onSelectUser(result.user.id);
      setCreatedCredential({
        name: result.user.name,
        phone: result.user.phone,
        accessCode: result.accessCode,
      });
      setNewName('');
      setNewNif('');
      setNewPhone('+244 9');
      setNewEmail('');
      setShowCreateModal(false);
      onNotify(`Utilizador ${result.user.name} registado na base de dados.`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0097B2]">
            Gestão de Utilizadores
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#181C2E]">
            Base de Recicladores ({users.length})
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0097B2] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#007E96]"
        >
          <Plus className="h-4 w-4" />
          <span>Novo Utilizador</span>
        </button>
      </div>

      {createdCredential && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#00BF63]/30 bg-[#00BF63]/10 px-5 py-4 text-sm text-[#08783F]">
          <div>
            <p className="font-bold">
              Conta criada para {createdCredential.name} ({createdCredential.phone})
            </p>
            <p className="mt-0.5 text-xs">
              Código de acesso único:{' '}
              <strong className="font-mono-tabular text-sm">{createdCredential.accessCode}</strong>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(createdCredential.accessCode);
                onNotify('Código copiado para a área de transferência.');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-[#181C2E] border border-[#ECF0F4]"
            >
              <Copy className="h-3.5 w-3.5" />
              Copiar código
            </button>
            <button
              type="button"
              onClick={() => setCreatedCredential(null)}
              aria-label="Fechar aviso"
              className="p-1.5 text-[#08783F]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A0A5BA]" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Pesquisar por nome, NIF/BI, e-mail ou telefone..."
            className="w-full rounded-xl border border-[#ECF0F4] bg-white py-2.5 pl-10 pr-4 text-sm text-[#181C2E] outline-none transition-colors focus:border-[#0097B2]"
          />
        </div>

        <div className="inline-flex rounded-xl border border-[#ECF0F4] bg-white p-1">
          {(['Todos', 'Ativo', 'Suspenso'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors ${
                statusFilter === status
                  ? 'bg-[#181C2E] text-white'
                  : 'text-[#676767] hover:text-[#181C2E]'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="overflow-hidden rounded-2xl border border-[#ECF0F4] bg-white lg:col-span-6">
          <div className="border-b border-[#ECF0F4] px-5 py-3.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#676767]">
              Lista de Utilizadores ({filteredUsers.length})
            </h2>
          </div>

          {filteredUsers.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-[#676767]">
              Nenhum utilizador encontrado na base de dados.
            </div>
          ) : (
            <div className="divide-y divide-[#ECF0F4]">
              {filteredUsers.map((user) => {
                const isSelected = selectedUser?.id === user.id;
                return (
                  <button
                    key={user.id}
                    type="button"
                    onClick={() => {
                      onSelectUser(user.id);
                      setIsEditing(false);
                    }}
                    className={`flex w-full items-center justify-between px-5 py-4 text-left transition-colors ${
                      isSelected ? 'bg-[#0097B2]/6' : 'hover:bg-[#F9FBFD]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-bold text-[#181C2E]">
                          {user.name}
                        </span>
                        {isSelected && (
                          <span className="h-1.5 w-1.5 rounded-full bg-[#0097B2]" />
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-[#676767]">
                        {user.roleLabel} · {user.phone || 'Sem telefone'}
                      </p>
                    </div>

                    <div className="ml-4 shrink-0 text-right">
                      <p className="font-mono-tabular text-xs font-bold text-[#0097B2]">
                        {formatPoints(user.pointsBalance)}
                      </p>
                      <p
                        className={`mt-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          user.status === 'Ativo'
                            ? 'text-[#00BF63]'
                            : 'text-[#E53935]'
                        }`}
                      >
                        {user.status}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-[#ECF0F4] bg-white p-6 lg:col-span-6">
          {selectedUser ? (
            <div>
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#ECF0F4] pb-5">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0097B2]">
                    Detalhes do Utilizador
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-[#181C2E]">
                    {selectedUser.name}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#676767]">
                    {selectedUser.roleLabel} {selectedUser.nif ? `· NIF/BI ${selectedUser.nif}` : ''}
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#676767]">
                    Estado da Conta
                  </p>
                  <p
                    className={`mt-0.5 text-sm font-bold uppercase ${
                      selectedUser.status === 'Ativo'
                        ? 'text-[#00BF63]'
                        : 'text-[#E53935]'
                    }`}
                  >
                    {selectedUser.status}
                  </p>
                </div>
              </div>

              {isEditing ? (
                <form onSubmit={handleSaveEdit} className="mt-5 space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="text-[11px] font-bold uppercase tracking-wider text-[#676767]">
                        Nome Completo
                      </label>
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-[#ECF0F4] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#181C2E] outline-none focus:border-[#0097B2]"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold uppercase tracking-wider text-[#676767]">
                        Perfil / Função
                      </label>
                      <input
                        type="text"
                        value={editRole}
                        onChange={(e) => setEditRole(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-[#ECF0F4] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#181C2E] outline-none focus:border-[#0097B2]"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold uppercase tracking-wider text-[#676767]">
                        E-mail
                      </label>
                      <input
                        type="email"
                        value={editEmail}
                        onChange={(e) => setEditEmail(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-[#ECF0F4] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#181C2E] outline-none focus:border-[#0097B2]"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold uppercase tracking-wider text-[#676767]">
                        Telefone
                      </label>
                      <input
                        type="text"
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-[#ECF0F4] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#181C2E] outline-none focus:border-[#0097B2]"
                        required
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-[#676767]">
                        NIF / Bilhete de Identidade
                      </label>
                      <input
                        type="text"
                        value={editNif}
                        onChange={(e) => setEditNif(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-[#ECF0F4] bg-[#F8FAFC] px-3.5 py-2.5 font-mono-tabular text-sm text-[#181C2E] outline-none focus:border-[#0097B2]"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-3 pt-2">
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0097B2] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#007E96]"
                    >
                      <Check className="h-4 w-4" />
                      <span>Guardar Registo</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditing(false)}
                      className="rounded-xl border border-[#ECF0F4] px-4 py-2.5 text-xs font-bold text-[#676767] hover:text-[#181C2E]"
                    >
                      Cancelar
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="mt-5 space-y-3 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-xs text-[#676767]">
                        <Mail className="h-3.5 w-3.5 text-[#A0A5BA]" />
                        E-mail
                      </span>
                      <span className="font-medium text-[#181C2E]">
                        {selectedUser.email || '—'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-xs text-[#676767]">
                        <Phone className="h-3.5 w-3.5 text-[#A0A5BA]" />
                        Telefone
                      </span>
                      <span className="font-mono-tabular font-medium text-[#181C2E]">
                        {selectedUser.phone || '—'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-[#676767]">Adesão</span>
                      <span className="font-mono-tabular font-medium text-[#181C2E]">
                        {selectedUser.joinedDate}
                      </span>
                    </div>
                  </div>

                  <div className="mt-6 grid grid-cols-3 gap-4 border-t border-[#ECF0F4] pt-5">
                    <div>
                      <p className="text-[11px] font-medium text-[#676767]">
                        Total Reciclagens
                      </p>
                      <p className="mt-1 font-mono-tabular text-lg font-bold text-[#181C2E]">
                        {formatNumber(selectedUser.totalRecyclings)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-[#676767]">
                        Pontos Acumulados
                      </p>
                      <p className="mt-1 font-mono-tabular text-lg font-bold text-[#0097B2]">
                        {formatNumber(selectedUser.pointsAccumulated)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-[#676767]">
                        Pontos Usados
                      </p>
                      <p className="mt-1 font-mono-tabular text-lg font-bold text-[#181C2E]">
                        {formatNumber(selectedUser.pointsUsed)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-[#ECF0F4] pt-4">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#676767]">
                      Saldo Disponível
                    </span>
                    <span className="font-mono-tabular text-lg font-bold text-[#0097B2]">
                      {formatPoints(selectedUser.pointsBalance)}
                    </span>
                  </div>

                  <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                    <button
                      type="button"
                      onClick={startEditing}
                      className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#ECF0F4] bg-white px-4 py-3 text-xs font-bold uppercase tracking-wider text-[#181C2E] transition-colors hover:border-[#0097B2] hover:text-[#0097B2]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Editar Registo</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleSuspend()}
                      className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-bold uppercase tracking-wider text-white transition-colors ${
                        selectedUser.status === 'Ativo'
                          ? 'bg-[#E53935] hover:bg-[#C62828]'
                          : 'bg-[#00BF63] hover:bg-[#009E52]'
                      }`}
                    >
                      {selectedUser.status === 'Ativo' ? (
                        <>
                          <UserX className="h-3.5 w-3.5" />
                          <span>Suspender Conta</span>
                        </>
                      ) : (
                        <>
                          <UserCheck className="h-3.5 w-3.5" />
                          <span>Reativar Conta</span>
                        </>
                      )}
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <p className="py-10 text-center text-sm text-[#676767]">
              Selecione um utilizador para consultar a ficha completa.
            </p>
          )}
        </section>
      </div>

      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#181C2E]/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#ECF0F4] pb-3.5">
              <h3 className="text-base font-bold text-[#181C2E]">
                Registar Novo Utilizador
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F0F5FA] text-[#181C2E] hover:bg-[#E2EAF2]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="mt-4 space-y-4">
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#676767]">
                  Nome Completo
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Nome do participante"
                  className="mt-1.5 w-full rounded-xl border border-[#ECF0F4] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#181C2E] outline-none focus:border-[#0097B2]"
                  required
                />
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#676767]">
                  NIF ou Bilhete de Identidade (opcional)
                </label>
                <input
                  type="text"
                  value={newNif}
                  onChange={(e) => setNewNif(e.target.value)}
                  placeholder="NIF ou B.I."
                  className="mt-1.5 w-full rounded-xl border border-[#ECF0F4] bg-[#F8FAFC] px-3.5 py-2.5 font-mono-tabular text-sm text-[#181C2E] outline-none focus:border-[#0097B2]"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#676767]">
                  Telefone
                </label>
                <input
                  type="tel"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="+244 9XX XXX XXX"
                  className="mt-1.5 w-full rounded-xl border border-[#ECF0F4] bg-[#F8FAFC] px-3.5 py-2.5 font-mono-tabular text-sm text-[#181C2E] outline-none focus:border-[#0097B2]"
                  required
                />
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#676767]">
                  E-mail (opcional)
                </label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="nome@dominio.ao"
                  className="mt-1.5 w-full rounded-xl border border-[#ECF0F4] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#181C2E] outline-none focus:border-[#0097B2]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-xl border border-[#ECF0F4] px-4 py-2.5 text-xs font-bold text-[#676767] hover:text-[#181C2E]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-[#0097B2] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#007E96] disabled:opacity-60"
                >
                  {submitting ? 'A criar...' : 'Criar Registo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
