"use client";

import { FormEvent, useState } from "react";
import { Check, Copy, KeyRound, Plus, Server } from "lucide-react";

type TeamSpeakServer = {
  id: string;
  name: string;
  description: string;
  host: string;
  queryPort: number;
  voicePort: number;
};

export function TeamSpeakKeyPanel({
  servers,
  reload,
  setMessage,
}: {
  servers: TeamSpeakServer[];
  reload: () => Promise<void>;
  setMessage: (message: string) => void;
}) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedServerId, setSelectedServerId] = useState(servers[0]?.id ?? "");
  const [creating, setCreating] = useState(false);
  const [generatedKey, setGeneratedKey] = useState("");
  const [copied, setCopied] = useState(false);

  const selectedServer = servers.find((server) => server.id === selectedServerId) ?? servers[0] ?? null;

  async function addServer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const response = await fetch("/api/teamspeak", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: formData.get("name"),
        description: formData.get("description"),
        host: formData.get("host"),
        queryPort: formData.get("queryPort"),
        voicePort: formData.get("voicePort"),
        apiKey: formData.get("apiKey"),
        queryUsername: formData.get("queryUsername"),
        queryPassword: formData.get("queryPassword"),
      }),
    });

    const data = (await response.json().catch(() => null)) as { server?: TeamSpeakServer; error?: string } | null;
    if (!response.ok) {
      setMessage(data?.error ?? "Could not add TeamSpeak server.");
      return;
    }

    form.reset();
    setShowAddForm(false);
    setSelectedServerId(data?.server?.id ?? "");
    setMessage("TeamSpeak server added.");
    await reload();
  }

  async function createServerAdminKey(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedServer) return;

    const formData = new FormData(event.currentTarget);
    setCreating(true);
    setGeneratedKey("");
    setCopied(false);
    const response = await fetch(`/api/teamspeak/${selectedServer.id}/privilege-key`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ description: formData.get("description") }),
    });
    setCreating(false);

    const data = (await response.json().catch(() => null)) as { token?: string; error?: string } | null;
    if (!response.ok) {
      setMessage(data?.error ?? `Could not create Server Admin privilege key (HTTP ${response.status}).`);
      return;
    }
    if (!data?.token) {
      setMessage("TeamSpeak did not return a privilege key. Check the panel service logs.");
      return;
    }

    setGeneratedKey(data.token);
    setMessage("Server Admin privilege key created.");
  }

  async function copyKey() {
    if (!generatedKey) return;
    await navigator.clipboard.writeText(generatedKey);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2_000);
  }

  return (
    <div className="space-y-5">
      <section className="gp-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="gp-title">TeamSpeak servers</p>
            <p className="mt-1 text-sm text-gp-dim">Add a ServerQuery connection and generate Server Admin keys.</p>
          </div>
          <button type="button" onClick={() => setShowAddForm((open) => !open)} className="gp-btn gp-btn-primary">
            <Plus className="h-4 w-4" />
            Add TeamSpeak
          </button>
        </div>

        {showAddForm ? (
          <form onSubmit={addServer} className="mt-5 space-y-4 border-t border-white/[0.08] pt-5">
            <div className="grid gap-3 md:grid-cols-2">
              <input name="name" required className="gp-input" placeholder="Display name" />
              <input name="host" required className="gp-input" placeholder="ServerQuery host or IP" />
            </div>
            <input name="description" className="gp-input" placeholder="Description (optional)" />
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1.5 text-xs font-semibold uppercase text-gp-mute">
                Query port
                <input name="queryPort" type="number" min={1} max={65535} defaultValue={10011} required className="gp-input" />
              </label>
              <label className="grid gap-1.5 text-xs font-semibold uppercase text-gp-mute">
                Voice port
                <input name="voicePort" type="number" min={1} max={65535} defaultValue={9987} required className="gp-input" />
              </label>
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              <input name="apiKey" className="gp-input" placeholder="API key (optional)" />
              <input name="queryUsername" className="gp-input" placeholder="Query username" />
              <input name="queryPassword" type="password" className="gp-input" placeholder="Query password" />
            </div>
            <div className="flex gap-2">
              <button className="gp-btn gp-btn-primary"><Plus className="h-4 w-4" />Add server</button>
              <button type="button" onClick={() => setShowAddForm(false)} className="gp-btn gp-btn-ghost">Cancel</button>
            </div>
          </form>
        ) : null}
      </section>

      <section className="gp-card p-4 sm:p-5">
        <div className="grid gap-5 lg:grid-cols-[minmax(240px,.75fr)_minmax(0,1.25fr)]">
          <div>
            <label className="gp-eyebrow" htmlFor="teamspeak-server">TeamSpeak server</label>
            <select
              id="teamspeak-server"
              className="gp-select mt-2 w-full"
              value={selectedServer?.id ?? ""}
              onChange={(event) => {
                setSelectedServerId(event.target.value);
                setGeneratedKey("");
                setCopied(false);
              }}
            >
              {servers.length === 0 ? <option value="">No servers added</option> : null}
              {servers.map((server) => <option key={server.id} value={server.id}>{server.name}</option>)}
            </select>

            {selectedServer ? (
              <div className="gp-inset mt-3 p-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Server className="h-4 w-4 text-cyan-200" />
                  {selectedServer.name}
                </div>
                <p className="mt-2 font-mono text-xs text-gp-dim">{selectedServer.host}:{selectedServer.voicePort}</p>
                {selectedServer.description ? <p className="mt-2 text-xs text-gp-mute">{selectedServer.description}</p> : null}
              </div>
            ) : null}
          </div>

          <div className="gp-inset p-4">
            <div className="flex items-center gap-3">
              <span className="gp-icon-btn"><KeyRound className="h-4 w-4" /></span>
              <div>
                <p className="text-sm font-semibold text-white">Server Admin privilege key</p>
                <p className="mt-1 text-xs text-gp-mute">Creates a one-time key for the Server Admin group.</p>
              </div>
            </div>
            <form onSubmit={createServerAdminKey} className="mt-4 grid gap-3">
              <input
                name="description"
                className="gp-input"
                defaultValue="Created from Intuitive Gamepanel"
                maxLength={120}
                placeholder="Key description"
              />
              <button disabled={!selectedServer || creating} className="gp-btn gp-btn-primary">
                <KeyRound className="h-4 w-4" />
                {creating ? "Creating..." : "Create Server Admin key"}
              </button>
            </form>

            {generatedKey ? (
              <div className="mt-4 rounded-lg border border-emerald-400/25 bg-emerald-400/10 p-3">
                <p className="gp-eyebrow text-emerald-200">New privilege key</p>
                <p className="mt-2 break-all font-mono text-sm text-emerald-50">{generatedKey}</p>
                <button type="button" onClick={copyKey} className="gp-btn gp-btn-ghost mt-3 h-9">
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied ? "Copied" : "Copy key"}
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );
}
