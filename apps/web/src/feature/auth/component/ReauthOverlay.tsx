import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { type SubmitEvent, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { useToast } from "@/shared/component";
import { CmvButton } from "@/shared/component/CmvButton";
import { CmvTextField } from "@/shared/component/CmvTextField";
import { confirmLeave, saveBeforeLeaving } from "@/shared/hook/useLeaveGuard";
import { authClient } from "@/shared/lib/auth";
import { inertOutside, LIVE_LAYER } from "@/shared/lib/modal-layer";
import { resetAccountData } from "../util/account-reset.util";

type ReauthOverlayProps = {
  /** Le compte qui a ouvert l'écran — le seul sous lequel on peut le reprendre. */
  owner: Readonly<{ id: string; email: string }>;
};

/**
 * La reconnexion SUR PLACE, posée par `RoleGate` quand la session tombe sous un écran déjà
 * ouvert (#336).
 *
 * Elle recouvre l'écran sans le démonter : c'est tout son objet. Renvoyer vers `/login` aurait jeté
 * le constructeur que le coach venait de remplir — la perte même que le constat reprochait. Le
 * voile est OPAQUE : sur un poste partagé, celui qui trouve l'onglet ne doit pas lire l'écran du
 * compte parti.
 *
 * L'e-mail n'est pas saisissable : on ne reprend l'écran que sous le compte qui l'a ouvert. Un autre
 * compte hériterait sinon du brouillon, et des données en cache, du précédent. Qui veut changer
 * de compte passe par « Changer de compte », qui purge tout avant de partir.
 *
 * « Changer de compte » sur une saisie non enregistrée propose de l'enregistrer (#682), mais pas
 * TOUT DE SUITE : la session est déjà tombée côté serveur, l'écriture finirait en 401 — ou, si un
 * autre compte a pris le cookie, une création partirait dans SA bibliothèque. L'enregistrement
 * attend donc la reconnexion, sur le même compte seulement.
 */
export function ReauthOverlay({ owner }: Readonly<ReauthOverlayProps>) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const titleId = useId();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // « Enregistrer » choisi avant de changer de compte : la reconnexion enregistre, puis part.
  const [saveOnReconnect, setSaveOnReconnect] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  /**
   * Tout ce qui l'entoure devient inerte, pas seulement l'écran (`RoleGate`) : le panneau de la
   * cloche, sorti par un portail, y échappait. Caché sous le voile, il retenait Tab dans sa boucle
   * (#931), et le mot de passe n'était plus atteignable.
   */
  useLayoutEffect(
    () => (dialogRef.current == null ? undefined : inertOutside(dialogRef.current)),
    [],
  );

  /**
   * Purge et part, sans rien demander. `ignoreBlocker` : quand un AUTRE compte a pris la session,
   * garder l'écran — ce que proposerait la garde d'une saisie non enregistrée (#327) — montrerait
   * le travail du premier sous l'identité du second.
   */
  function leaveForLogin() {
    resetAccountData(queryClient);
    void navigate({ to: "/login", replace: true, ignoreBlocker: true });
  }

  // Le choix du coach, lui, demande AVANT de purger : sa saisie se reprend en se reconnectant.
  // « Enregistrer » ramène au mot de passe : rien ne s'écrit sans session.
  // « Annuler » à une seconde demande oublie la première : le coach reste, sur son compte.
  async function switchAccount() {
    const choice = await confirmLeave({ saveNow: false });
    setSaveOnReconnect(choice === "save");
    if (choice === "leave") leaveForLogin();
    if (choice !== "save") return;
    const field = formRef.current?.elements.namedItem("password");
    if (field instanceof HTMLInputElement) field.focus();
  }

  /**
   * La reconnexion demandée pour enregistrer : enregistre, puis déconnecte — la session est de
   * nouveau valide, purger et partir ne suffirait plus — et part. Un échec laisse le coach sur son
   * écran, reconnecté : l'écran dit pourquoi, comme à tout enregistrement. Vrai s'il est parti.
   */
  async function saveThenLeave(): Promise<boolean> {
    if (!(await saveBeforeLeaving())) return false;
    await authClient.signOut();
    leaveForLogin();
    return true;
  }

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const { data, error: signInError } = await authClient.signIn.email({
        email: owner.email,
        password,
      });
      if (signInError) {
        setError(t("auth.errors.invalidCredentials"));
        return;
      }
      // Garde-fou : l'e-mail est celui du compte parti, mais il a pu changer entre-temps. Un autre
      // identifiant ne reprend PAS l'écran : il repart de zéro, comme à une connexion ordinaire.
      if (data?.user.id !== owner.id) {
        leaveForLogin();
        return;
      }
      // Les lectures tombées en 401 pendant la perte restent en erreur jusqu'à leur prochain
      // chargement : on les relance toutes, la fenêtre partie l'écran doit être juste.
      await queryClient.invalidateQueries();
      if (!saveOnReconnect) {
        toast.success(t("auth.reauth.restored"));
      } else if (!(await saveThenLeave())) {
        // L'écran dit pourquoi rien n'est parti ; ceci dit ce que devient le changement de compte.
        toast.info(t("auth.reauth.switchAbandoned"));
      }
    } catch {
      setError(t("auth.errors.generic"));
    } finally {
      setSubmitting(false);
    }
  }

  return createPortal(
    // `open` et non `showModal()` : l'écran dessous est déjà mis hors d'atteinte par `inert`
    // (`RoleGate`), et `showModal` laisserait Échap fermer la fenêtre sans reconnexion.
    // Les marges, bordure et tailles par défaut d'un `<dialog>` sont remises à zéro pour le voile.
    // Rendue dans `body`, en calque vivant : un panneau sorti par un portail (celui de la cloche)
    // rend inerte toute l'application autour de lui (#931), et la fenêtre l'aurait été avec elle.
    <dialog
      {...LIVE_LAYER}
      ref={dialogRef}
      open
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-[55] m-0 flex h-full max-h-none w-full max-w-none items-center justify-center border-0 bg-cmv-bg-0 p-4"
    >
      <div className="w-full max-w-sm rounded-xl border border-cmv-border bg-cmv-surface p-6">
        <h1 id={titleId} className="mb-2 font-cmv-display text-2xl text-cmv-text-hi">
          {t("auth.reauth.title")}
        </h1>
        <p className="mb-6 text-sm text-cmv-text-mid">{t("auth.reauth.body")}</p>
        <form ref={formRef} onSubmit={onSubmit} className="flex flex-col gap-4">
          {saveOnReconnect ? (
            <p className="text-sm text-cmv-text-hi">{t("auth.reauth.saveFirst")}</p>
          ) : null}
          <p className="text-sm text-cmv-text-mid">
            {t("auth.reauth.account")}{" "}
            <span className="font-medium text-cmv-text-hi">{owner.email}</span>
          </p>
          <CmvTextField
            label={t("common.password")}
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          {error != null && <p className="text-sm text-cmv-error-on">{error}</p>}
          <CmvButton type="submit" disabled={submitting} fullWidth>
            {submitting ? t("auth.login.submitting") : t("auth.reauth.submit")}
          </CmvButton>
        </form>
        <div className="mt-2">
          <CmvButton variant="ghost" onClick={switchAccount} fullWidth>
            {t("auth.reauth.switchAccount")}
          </CmvButton>
        </div>
      </div>
    </dialog>,
    document.body,
  );
}
