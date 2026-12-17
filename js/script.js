"use strict";

const MOBILE_BREAKPOINT = 768;
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled])';

const popupOverlay = document.getElementById("popup-overlay");
let activePopup = null;
let lastTrigger = null;

function openPopup(id, trigger) {
    const popup = document.getElementById(id);
    if (!popup || !popupOverlay) return;
    if (activePopup) closePopup(false);

    activePopup = popup;
    lastTrigger = trigger || null;

    popup.classList.add("open-popup");
    popupOverlay.classList.add("open-popup");
    document.body.classList.add("popup-open");

    const first = popup.querySelector("[data-autofocus]") || popup.querySelector(FOCUSABLE);
    if (first) first.focus({ preventScroll: true });
}

function closePopup(restoreFocus = true) {
    if (!activePopup) return;

    activePopup.classList.remove("open-popup");
    popupOverlay.classList.remove("open-popup");
    document.body.classList.remove("popup-open");
    activePopup = null;

    if (restoreFocus && lastTrigger) lastTrigger.focus({ preventScroll: true });
    lastTrigger = null;
}

function trapFocus(e) {
    const items = [...activePopup.querySelectorAll(FOCUSABLE)].filter(el => el.offsetParent !== null);
    if (!items.length) return;

    const first = items[0];
    const last = items[items.length - 1];

    if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
    }
}

function initPopups() {
    if (!popupOverlay) return;

    document.addEventListener("click", e => {
        const opener = e.target.closest("[data-popup-target]");
        if (opener) {
            openPopup(opener.dataset.popupTarget, opener);
            return;
        }
        if (e.target.closest("[data-popup-close]")) closePopup();
    });

    document.addEventListener("keydown", e => {
        if (!activePopup) return;

        if (e.key === "Escape") {
            closePopup();
        } else if (e.key === "Tab") {
            trapFocus(e);
        }
    });
}

function initTypewriter() {
    const targets = [...document.querySelectorAll(".typewriter")];
    if (!targets.length) return Promise.resolve();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return Promise.resolve();

    const terminal = targets[0].closest(".terminal");
    const texts = targets.map(el => el.textContent);
    const speeds = [70, 15];
    const delays = [600, 500];

    if (terminal) terminal.style.minHeight = `${terminal.offsetHeight}px`;
    targets.forEach(el => { el.textContent = ""; });

    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

    async function run() {
        for (let i = 0; i < targets.length; i++) {
            const el = targets[i];
            el.classList.add("typing");
            await wait(delays[i] ?? 500);

            for (const char of texts[i]) {
                el.textContent += char;
                await wait(speeds[i] ?? 15);
            }

            if (i < targets.length - 1) el.classList.remove("typing");
        }
        if (terminal) terminal.style.minHeight = "";
    }

    return run();
}

function initTerminalWindow() {
    const terminal = document.getElementById("terminal");
    const reopen = document.getElementById("terminal-reopen");
    if (!terminal || !reopen) return;

    function setMaximized(state) {
        terminal.classList.toggle("maximized", state);
        document.body.classList.toggle("terminal-maximized", state);
    }

    function closeTerminal() {
        setMaximized(false);
        terminal.classList.add("closed");
        reopen.hidden = false;
    }

    function reopenTerminal() {
        terminal.classList.remove("closed", "minimized");
        reopen.hidden = true;
    }

    function toggleMinimize() {
        setMaximized(false);
        terminal.style.minHeight = ""; // évite le conflit avec l'effet typewriter
        terminal.classList.toggle("minimized");
    }

    function toggleMaximize() {
        terminal.classList.remove("minimized");
        setMaximized(!terminal.classList.contains("maximized"));
    }

    const actions = {
        close: closeTerminal,
        minimize: toggleMinimize,
        maximize: toggleMaximize
    };

    terminal.addEventListener("click", e => {
        const btn = e.target.closest("[data-terminal-action]");
        if (btn) actions[btn.dataset.terminalAction]?.();
    });

    reopen.addEventListener("click", reopenTerminal);

    document.addEventListener("keydown", e => {
        if (e.key === "Escape" && terminal.classList.contains("maximized")) {
            setMaximized(false);
        }
    });
}
function initTerminalShell() {
    const terminal = document.getElementById("terminal");
    const body = terminal?.querySelector(".terminal-body");
    if (!terminal || !body) return;

    const root = document.documentElement;
    const SECTIONS = ["presentation", "parcours", "competences", "projets", "veille"];
    const PAD = 13;

    /* ---------- Utilitaires ---------- */

    const norm = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const esc = s => s.replace(/\{\{/g, "{ {");
    const bullet = text => `  {{k|•}} ${text}`;
    const row = (name, desc) => [`{{k|${name.padEnd(PAD)}}}${desc}`, "sh-row"];
    const link = (url, label) => `{{a|${url}|${label}}}`;
    const docLine = (url, label) => bullet(link(url, label));

    // Mini-balisage : {{classe|texte}} et {{a|url|texte}} (toujours inséré via textContent)
    function renderRich(text, parent) {
        const re = /\{\{(.+?)\}\}/g;
        let last = 0;
        let m;
        while ((m = re.exec(text))) {
            if (m.index > last) parent.append(text.slice(last, m.index));
            const [kind, ...rest] = m[1].split("|");
            if (kind === "a" || kind === "dl") {
                const a = document.createElement("a");
                a.className = "sh-link";
                a.href = rest[0];
                a.textContent = rest.slice(1).join("|") || rest[0];
                if (kind === "dl") {
                    a.setAttribute("download", "");
                } else {
                    a.target = "_blank";
                    a.rel = "noopener noreferrer";
                }
                parent.append(a);
            } else {
                const s = document.createElement("span");
                s.className = `sh-${kind}`;
                s.textContent = rest.join("|");
                parent.append(s);
            }
            last = re.lastIndex;
        }
        if (last < text.length) parent.append(text.slice(last));
    }

    /* ---------- Données du portfolio ---------- */

    const CV_URL = "fichiers/CV Mohamed MIQYASS.pdf";
    const LINKEDIN = "https://www.linkedin.com/in/mohamed-miqyass";
    const GITHUB = "https://github.com/MohamedMIQYASS";
    const REPO = "https://github.com/MohamedMIQYASS/Portfolio";

    const PROJETS = [
        {
            id: "nutanix",
            titre: "Infrastructure réseau virtuelle avec Nutanix",
            cadre: "1ère année de BTS SIO - Atelier de professionnalisation",
            detail: [
                "{{b|Services proposés :}}",
                ...["DNS/DHCP", "Annuaire Active Directory", "Protection IDS/IPS", "NTP", "Serveur web - apache2", "FTP"].map(bullet)
            ]
        },
        {
            id: "wordpress",
            titre: "Site web de produits cosmétiques avec WordPress",
            cadre: "1ère année de BTS SIO - Atelier de professionnalisation",
            detail: ["Création d'un site web promouvant des produits cosmétiques grâce à WordPress."]
        },
        {
            id: "reseau",
            titre: "Infrastructure réseau physique",
            cadre: "2ème année de BTS SIO - Atelier de professionnalisation",
            detail: [
                "{{b|Activités réalisées :}}",
                ...["Mise en place de VLAN", "Configuration d'un routeur-parefeu Stormshield SN210", "Annuaire Active Directory", "Services DNS/DHCP"].map(bullet),
                "",
                "{{b|Documentations :}}",
                docLine("doc/GSB - Contexte.pdf", "Contexte de la mission"),
                docLine("doc/GSB - Contexte.pdf", "Câblage du réseau")
            ]
        },
        {
            id: "glpi",
            titre: "Solution de gestion de tickets - GLPI",
            cadre: "2ème année de BTS SIO - Parcours de professionnalisation",
            detail: [
                "{{b|But du projet :}} inventer une ESN (différents types d'utilisateurs et de problèmes) et mettre en place une solution de gestion de tickets GLPI pour répondre à ses problématiques techniques.",
                "",
                "{{b|Outils utilisés :}} Apache, MariaDB, PHP, MySQL, Debian, Proxmox",
                "",
                "{{b|Documentations :}}",
                docLine("doc/BLOC 1 Mise en place de GLPI.pdf", "Procédure réalisée"),
                docLine("doc/consignes GLPI.pdf", "Consignes")
            ]
        }
    ];

    const ARTICLES = [
        {
            tag: "Article 1 - Septembre", source: "Redhat Blog",
            url: "https://www.redhat.com/en/blog/building-zero-trust-networks-red-hat-ansible",
            resume: "Comment Ansible Automation Platform (Red Hat) aide à sécuriser les infrastructures réseau en automatisant le Zero Trust : aucune confiance implicite accordée aux utilisateurs, appareils ou connexions, et des accès contrôlés par des règles définies."
        },
        {
            tag: "Article 2 - Octobre", source: "Medium",
            url: "https://medium.com/@WilsonLeee/ucl-comp0235-data-engineering-week-2-devops-ansible-and-postgresql-4c64e275914f",
            resume: "Utilisation d'Ansible pour centraliser la gestion de plusieurs machines Linux : un serveur de contrôle communique en SSH avec les machines distantes et applique des Playbooks YAML (installation de logiciels, fichiers de configuration, déploiement de services)."
        },
        {
            tag: "Article 3 - Novembre", source: "Cisco Blogs",
            url: "https://blogs.cisco.com/news/turn-distributed-capacity-into-ai-infrastructure",
            resume: "Cisco et NVIDIA présentent l'AI Inference Routing, une approche pour mieux exploiter les serveurs, centres de données et infrastructures réseau répartis sur plusieurs sites afin d'exécuter des applications d'intelligence artificielle."
        },
        {
            tag: "Article 4 - Décembre", source: "Medium",
            url: "https://medium.com/@chamika_uduwaka/opsguardian-building-an-automated-vm-monitoring-and-incident-response-system-with-ansible-2e4798428d96",
            resume: "OpsGuardian : une infrastructure de supervision automatisée (Ansible, Prometheus, Grafana, Alertmanager) qui surveille des machines virtuelles Linux sur AWS : processeur, mémoire, espace disque et disponibilité."
        }
    ];

    /* ---------- Affichage ---------- */

    const output = document.createElement("div");
    output.className = "shell-output";
    output.setAttribute("role", "log");
    output.setAttribute("aria-live", "polite");

    const promptTop = path =>
        `<span class="p-frame">┌──(</span><span class="p-user">mohamed㉿kali</span><span class="p-frame">)-[</span><span class="p-path">${path}</span><span class="p-frame">]</span>`;
    const promptDollar = `<span class="p-frame">└─</span><span class="p-dollar">$</span>`;

    const livePrompt = document.createElement("div");
    livePrompt.className = "prompt shell-prompt";
    const liveTop = document.createElement("div");
    const liveLine = document.createElement("div");
    liveLine.className = "shell-inputline";
    liveLine.innerHTML = promptDollar;

    const input = document.createElement("input");
    input.type = "text";
    input.className = "shell-input";
    input.spellcheck = false;
    input.autocomplete = "off";
    input.autocapitalize = "off";
    input.setAttribute("autocorrect", "off");
    input.setAttribute("enterkeyhint", "send");
    input.setAttribute("aria-label", "Saisir une commande (tapez help pour la liste)");
    liveLine.append(input);
    livePrompt.append(liveTop, liveLine);

    const shell = document.createElement("div");
    shell.className = "shell";
    shell.append(output, livePrompt);
    body.append(shell);
    terminal.classList.add("interactive");

    let cwd = "~";
    const setCwd = path => {
        cwd = path;
        liveTop.innerHTML = promptTop(path);
    };
    setCwd("~");

    const scrollDown = () => { body.scrollTop = body.scrollHeight; };

    function print(lines) {
        const block = document.createElement("div");
        block.className = "sh-block";
        for (const item of lines) {
            const [text, cls] = Array.isArray(item) ? item : [item, ""];
            const div = document.createElement("div");
            div.className = cls ? `sh-line ${cls}` : "sh-line";
            renderRich(text, div);
            block.append(div);
        }
        output.append(block);
        scrollDown();
    }

    function echo(text) {
        const wrap = document.createElement("div");
        wrap.className = "prompt shell-echo";
        const top = document.createElement("div");
        top.innerHTML = promptTop(cwd);
        const line = document.createElement("div");
        line.innerHTML = `${promptDollar} `;
        const cmd = document.createElement("span");
        cmd.textContent = text;
        line.append(cmd);
        wrap.append(top, line);
        output.append(wrap);
    }

    /* ---------- Navigation / fenêtre ---------- */

    function restoreWindow() {
        terminal.classList.remove("maximized");
        document.body.classList.remove("terminal-maximized");
    }

    function goTo(section) {
        restoreWindow();
        document.getElementById(section)?.scrollIntoView({ block: "start" });
        setCwd(section === "presentation" ? "~" : `~/${section}`);
    }

    function resolveSection(arg) {
        const t = norm(arg).replace(/^~\/?/, "").replace(/\/+$/, "");
        if (["", "..", "accueil", "home"].includes(t)) return "presentation";
        const exact = SECTIONS.find(s => s === t);
        if (exact) return exact;
        const matches = SECTIONS.filter(s => s.startsWith(t));
        return matches.length === 1 ? matches[0] : null;
    }

    /* ---------- Commandes ---------- */

    const HELP_ROWS = [
        ["whoami", "Me présenter (alias : whoaim)"],
        ["parcours", "Parcours scolaire"],
        ["stages", "Stages et entreprises"],
        ["comp", "Liste de mes compétences"],
        ["projets", "Mes projets (projets <n> = détail)"],
        ["veille", "Mon sujet de veille"],
        ["sources", "Mes sites de veille"],
        ["articles", "Articles utilisés (articles <n> = résumé)"],
        ["docs", "Tous les documents (PDF)"],
        ["cv", "Télécharger mon CV"],
        ["contact", "Ouvrir le formulaire de contact"],
        ["linkedin", "Mon profil LinkedIn"],
        ["github", "Mon GitHub et le dépôt du portfolio"],
        ["ls", "Lister les sections du site"],
        ["cd <section>", "Aller à une section du site"],
        ["theme", "Changer de thème (clair / sombre)"],
        ["clear", "Nettoyer l'écran"],
        ["reset", "Restaurer le terminal d'origine"],
        ["history", "Historique des commandes"],
        ["exit", "Fermer le terminal"]
    ];

    const COMMANDS = {
        help() {
            print([
                "{{h|Commandes disponibles}}",
                ...HELP_ROWS.map(([n, d]) => row(n, d)),
                "",
                "{{dim|Astuces : Tab pour compléter, ↑ / ↓ pour l'historique, Ctrl+L pour nettoyer.}}"
            ]);
        },

        whoami() {
            print([
                "{{h|Mohamed MIQYASS}}",
                row("Formation", "BTS SIO option SISR (2ème année)"),
                row("Lycée", "Benjamin Franklin - Orléans"),
                row("SISR", "Solutions d'infrastructures, systèmes et réseaux"),
                row("Objectif", "Intégrer un bachelor informatique après le BTS"),
                row("Métier visé", "Administration réseaux et systèmes, cybersécurité"),
                row("Veille", "L'automatisation de l'administration réseaux et systèmes"),
                "",
                "{{dim|Pour en savoir plus : parcours, comp, projets, veille, contact}}"
            ]);
        },

        parcours() {
            print([
                "{{h|Parcours scolaire}}",
                "{{b|BTS SIO - Option SISR}} {{dim|(2025-2027)}}",
                "  Lycée Benjamin Franklin - Orléans",
                "",
                "{{b|BUT Informatique}} {{dim|(2024-2025)}}",
                "  IUT d'Orléans",
                bullet("Développement web en HTML/CSS"),
                bullet("Applications en Java (JavaFX) et Python"),
                bullet("Gestion de SGBDR (MySQL, MariaDB) en SQL"),
                "",
                "{{b|BAC STI2D - Option SIN}} {{dim|(2024)}}",
                "  Lycée Benjamin Franklin - Orléans",
                bullet("Interfaces IHM avec Profilab Expert"),
                bullet("Programmation de cartes Arduino en C++"),
                bullet("Élaboration de réseaux TCP/IP"),
                "",
                "{{dim|Parcours professionnel : tapez}} {{k|stages}}"
            ]);
        },

        stages() {
            print([
                "{{h|Stage de 1ère année de BTS SIO}}",
                row("Période", "18 mai - 3 juillet 2026"),
                row("Entreprise", "Kleber Malecot - Neuville-aux-Bois"),
                row("Activité", "Distribution, location et maintenance d'engins de chantier (TP) et d'équipements agricoles ; concessionnaire de grands constructeurs (dont Volvo CE)."),
                "{{b|Activités réalisées :}}",
                ...[
                    "Configuration de téléphones pour les employés / techniciens",
                    "Changement de composants sur des ordinateurs",
                    "Établissement d'un pont wifi entre plusieurs bâtiments",
                    "Élaboration d'un inventaire des appareils connectés d'un site",
                    "Changement de domaine Windows sur certains ordinateurs",
                    "Gestion de dysfonctionnements sur certains appareils"
                ].map(bullet),
                "{{dim|Documents associés : tapez}} {{k|docs}}",
                "",
                "{{h|Stage de 2ème année de BTS SIO}}",
                row("Période", "4 janvier - 19 février 2027"),
                row("Entreprise", "Knauf Therm Sud-Ouest - Colomiers"),
                row("Activité", "Fabrication de matériaux pour le bâtiment, notamment l'isolation thermique en polystyrène expansé (PSE), au sein du groupe Knauf.")
            ]);
        },

        comp() {
            print([
                "{{h|Réseau}}",
                ...[
                    "Active Directory", "VLAN", "FAT/NTFS", "Access List", "IPv4/IPv6",
                    "NAT/PAT", "Analyse de trames (Wireshark)", "DHCP/DNS", "Messagerie Postfix"
                ].map(bullet),
                "",
                "{{h|Cybersécurité}}",
                ...[
                    "Recenser les traitements sur les DCP",
                    "Appliquer le RGPD",
                    "Identifier les risques liés au traitement/diffusion des DCP",
                    "Sensibiliser les utilisateurs à la protection des DCP",
                    "Protéger l'identité numérique d'une entreprise"
                ].map(bullet),
                "",
                "{{h|Développement (BUT / STI2D)}}",
                ...[
                    "HTML/CSS", "Java (JavaFX) et Python", "SQL (MySQL, MariaDB)",
                    "C++ (Arduino)", "Profilab Expert"
                ].map(bullet)
            ]);
        },

        projets(args) {
            const arg = norm(args.join(" "));
            if (arg) {
                const index = Number(arg) - 1;
                const p = Number.isInteger(index) && PROJETS[index]
                    ? PROJETS[index]
                    : PROJETS.find(x => x.id.startsWith(arg));
                if (!p) {
                    print([`{{err|projets: ${esc(args.join(" "))}: projet introuvable}}`, "{{dim|Tapez}} {{k|projets}} {{dim|pour voir la liste.}}"]);
                    return;
                }
                print([`{{h|${p.titre}}}`, `{{dim|${p.cadre}}}`, "", ...p.detail]);
                return;
            }
            print([
                "{{h|Projets}}",
                ...PROJETS.map((p, i) => [`{{k|${String(i + 1).padEnd(3)}}}${p.titre} {{dim|(${p.cadre.split(" - ")[0]})}}`, "sh-row sh-row-sm"]),
                "",
                "{{dim|Détail d'un projet :}} {{k|projets <n>}} {{dim|(ex : projets 4)}}"
            ]);
        },

        veille() {
            print([
                "{{h|Sujet de veille : l'automatisation de l'administration des réseaux et systèmes}}",
                "Utiliser des scripts et des outils spécialisés pour automatiser les tâches habituellement réalisées à la main par les techniciens et administrateurs.",
                "",
                row("Systèmes", "Création de comptes Active Directory, installation de logiciels, mises à jour des serveurs, configuration de machines Windows et Linux."),
                row("Réseaux", "Configuration de switchs et routeurs, création de VLAN, règles de pare-feu, supervision de la disponibilité des équipements."),
                row("Outils", "Python, PowerShell, Ansible, Terraform"),
                "",
                "Objectifs : gagner du temps, limiter les erreurs humaines et améliorer la gestion des infrastructures.",
                "",
                "{{dim|Voir aussi :}} {{k|sources}}{{dim|,}} {{k|articles}}"
            ]);
        },

        sources() {
            print([
                "{{h|Mes sites de veille}}",
                bullet(link("https://www.inoreader.com/", "Inoreader")),
                bullet(link("https://feedly.com/", "Feedly"))
            ]);
        },

        articles(args) {
            const n = Number(args[0]);
            if (args.length) {
                const a = ARTICLES[n - 1];
                if (!Number.isInteger(n) || !a) {
                    print([`{{err|articles: ${esc(args[0])}: article introuvable (1 à ${ARTICLES.length})}}`]);
                    return;
                }
                print([`{{h|${a.tag} - ${a.source}}}`, a.resume, link(a.url, "Lire l'article")]);
                return;
            }
            print([
                "{{h|Articles utilisés}}",
                ...ARTICLES.map((a, i) => [`{{k|${String(i + 1).padEnd(3)}}}${a.tag} - ${a.source}`, "sh-row sh-row-sm"]),
                "",
                "{{dim|Résumé d'un article :}} {{k|articles <n>}} {{dim|(ex : articles 2)}}"
            ]);
        },

        docs() {
            print([
                "{{h|Documents}}",
                "{{b|Stage 1ère année}}",
                docLine("doc/Rapport pont wifi Mohamed MIQYASS.pdf", "Rapport sur l'établissement d'un pont wifi"),
                docLine("doc/PRISES DE NOTES 3CX STAGE.pdf", "Prises de notes sur 3CX"),
                docLine("doc/PRISES DE NOTES 3CX STAGE.pdf", "Prises de notes sur Grafana"),
                docLine("doc/Rapport d'intervention Mohamed MIQYASS.pdf", "Rapport d'intervention"),
                "{{b|Projet réseau physique}}",
                docLine("doc/GSB - Contexte.pdf", "Contexte de la mission"),
                docLine("doc/GSB - Contexte.pdf", "Câblage du réseau"),
                "{{b|Projet GLPI}}",
                docLine("doc/BLOC 1 Mise en place de GLPI.pdf", "Procédure réalisée"),
                docLine("doc/consignes GLPI.pdf", "Consignes"),
                "{{b|Autre}}",
                bullet(`{{dl|${CV_URL}|CV Mohamed MIQYASS.pdf}}`)
            ]);
        },

        cv() {
            print(["Mon CV : {{dl|" + CV_URL + "|CV Mohamed MIQYASS.pdf}}"]);
        },

        contact() {
            print(["{{ok|Ouverture du formulaire de contact...}}"]);
            restoreWindow();
            openPopup("popup-contact", input);
        },

        linkedin() {
            print(["LinkedIn : " + link(LINKEDIN, LINKEDIN)]);
        },

        github() {
            print([
                "GitHub : " + link(GITHUB, GITHUB),
                "Dépôt du portfolio : " + link(REPO, REPO)
            ]);
        },

        ls() {
            print([
                SECTIONS.map(s => `{{dir|${s}/}}`).join("  ") + `  {{dl|${CV_URL}|cv.pdf}}`,
                "{{dim|Utilisez}} {{k|cd <section>}} {{dim|pour y aller.}}"
            ]);
        },

        cd(args) {
            const section = resolveSection(args[0] ?? "");
            if (!section) {
                print([`{{err|bash: cd: ${esc(args[0])}: Aucun fichier ou dossier de ce type}}`]);
                return;
            }
            goTo(section);
        },

        pwd() {
            print([cwd === "~" ? "/home/mohamed" : `/home/mohamed/${cwd.slice(2)}`]);
        },

        theme(args) {
            const toggle = document.getElementById("theme-toggle");
            if (!toggle) return;
            const want = norm(args[0] ?? "");
            const isDark = root.classList.contains("dark-mode");
            const target = ["sombre", "dark"].includes(want) ? true
                : ["clair", "light"].includes(want) ? false
                : !isDark;
            if (target !== isDark) toggle.click();
            print([`{{ok|Thème ${target ? "sombre" : "clair"} activé.}}`]);
        },

        date() {
            print([new Date().toLocaleString("fr-FR", { dateStyle: "full", timeStyle: "medium" })]);
        },

        echo(args) {
            print([esc(args.join(" "))]);
        },

        history() {
            print(history.map((c, i) => `{{dim|${String(i + 1).padStart(3)}}}  ${esc(c)}`));
        },

        clear() {
            output.textContent = "";
            body.classList.add("cleared");
            scrollDown();
        },

        reset() {
            output.textContent = "";
            body.classList.remove("cleared");
            setCwd("~");
            body.scrollTop = 0;
        },

        sudo() {
            print(["{{err|mohamed n'est pas dans le fichier sudoers. Cet incident sera signalé. 😉}}"]);
        },

        exit() {
            terminal.querySelector('[data-terminal-action="close"]')?.click();
        }
    };

    const ALIASES = {
        whoaim: "whoami", qui: "whoami", moi: "whoami", about: "whoami",
        competences: "comp", skills: "comp",
        formation: "parcours", cursus: "parcours",
        stage: "stages",
        projet: "projets", projects: "projets",
        source: "sources",
        article: "articles",
        doc: "docs", documents: "docs",
        mail: "contact",
        "?": "help", aide: "help", man: "help",
        cls: "clear",
        logout: "exit", quit: "exit",
        ll: "ls", dir: "ls",
        mode: "theme"
    };

    const COMPLETABLE = [...Object.keys(COMMANDS), ...Object.keys(ALIASES).filter(a => /^[a-z]/.test(a))];

    /* ---------- Exécution ---------- */

    const history = [];
    let historyIndex = 0;
    let draft = "";

    function execute(raw) {
        const line = raw.trim();
        echo(raw);
        if (!line) return;

        if (history[history.length - 1] !== line) history.push(line);
        historyIndex = history.length;

        const [cmdRaw, ...args] = line.split(/\s+/);
        const key = norm(cmdRaw);
        const name = Object.hasOwn(ALIASES, key) ? ALIASES[key] : key;
        const command = Object.hasOwn(COMMANDS, name) ? COMMANDS[name] : null;

        if (!command) {
            print([
                `{{err|bash: ${esc(cmdRaw)}: commande introuvable}}`,
                "{{dim|Tapez}} {{k|help}} {{dim|pour voir les commandes disponibles.}}"
            ]);
            return;
        }
        command(args);
    }

    function complete() {
        const value = input.value;
        const parts = value.split(/\s+/);
        const current = norm(parts[parts.length - 1]);
        let pool;

        if (parts.length === 1) {
            pool = COMPLETABLE;
        } else if (["cd"].includes(norm(parts[0])) && parts.length === 2) {
            pool = SECTIONS;
        } else {
            return;
        }

        const matches = [...new Set(pool.filter(c => c.startsWith(current)))];
        if (!matches.length) return;

        const prefix = parts.slice(0, -1).join(" ");
        const join = word => (prefix ? `${prefix} ` : "") + word;

        if (matches.length === 1) {
            input.value = join(matches[0]) + " ";
            return;
        }

        let common = matches[0];
        for (const m of matches) {
            while (!m.startsWith(common)) common = common.slice(0, -1);
        }
        if (common.length > current.length) {
            input.value = join(common);
        } else {
            echo(value);
            print([matches.map(m => `{{k|${m}}}`).join("  ")]);
        }
    }

    input.addEventListener("keydown", e => {
        if (e.isComposing) return;

        if (e.key === "Enter") {
            e.preventDefault();
            const value = input.value;
            input.value = "";
            draft = "";
            execute(value);
        } else if (e.key === "Tab" && input.value.trim()) {
            e.preventDefault();
            complete();
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            if (!history.length) return;
            if (historyIndex === history.length) draft = input.value;
            historyIndex = Math.max(0, historyIndex - 1);
            input.value = history[historyIndex];
        } else if (e.key === "ArrowDown") {
            e.preventDefault();
            if (historyIndex >= history.length) return;
            historyIndex++;
            input.value = historyIndex === history.length ? draft : history[historyIndex];
        } else if (e.ctrlKey && e.key.toLowerCase() === "l") {
            e.preventDefault();
            COMMANDS.clear();
        } else if (e.ctrlKey && e.key.toLowerCase() === "c" && input.selectionStart === input.selectionEnd) {
            e.preventDefault();
            echo(`${input.value}^C`);
            input.value = "";
            draft = "";
            historyIndex = history.length;
        }
    });

    // Un clic dans le terminal (hors sélection de texte ou lien) donne le focus à la ligne de commande
    body.addEventListener("click", e => {
        if (e.target.closest("a")) return;
        if (!window.getSelection().isCollapsed) return;
        input.focus({ preventScroll: true });
    });

    print(["{{dim|Terminal interactif : tapez}} {{k|help}} {{dim|pour lister les commandes (essayez}} {{k|comp}}{{dim|,}} {{k|whoami}}{{dim|...)}}"]);
}

function initBanner() {
    document.querySelectorAll(".terminal-banner pre").forEach(pre => {
        const lines = pre.textContent.replace(/\r/g, "").split("\n");

        // retire les lignes vides au début et à la fin
        while (lines.length && !lines[0].trim()) lines.shift();
        while (lines.length && !lines[lines.length - 1].trim()) lines.pop();

        // retire l'indentation commune à toutes les lignes
        const indent = Math.min(...lines.filter(l => l.trim()).map(l => l.match(/^ */)[0].length));
        pre.textContent = lines.map(l => l.slice(indent)).join("\n");
    });
}

function initNav() {
    const nav = document.querySelector("nav");
    const navUl = nav?.querySelector("ul");
    const blob = nav?.querySelector(".nav-blob");
    const burger = nav?.querySelector(".burger");
    if (!nav || !navUl || !blob || !burger) return;

    const allLinks = navUl.querySelectorAll("a");
    const sectionLinks = navUl.querySelectorAll('a[href^="#"]');
    const isMobile = () => window.innerWidth <= MOBILE_BREAKPOINT;

    function closeMenu() {
        navUl.classList.remove("open");
        burger.setAttribute("aria-expanded", "false");
    }

    function moveBlob(link) {
        if (isMobile()) return;
        const li = link.closest("li");
        blob.style.left = `${li.offsetLeft}px`;
        blob.style.top = `${li.offsetTop}px`;
        blob.style.width = `${li.offsetWidth}px`;
        blob.style.height = `${li.offsetHeight}px`;
        blob.style.opacity = "1";
    }

    function resetBlobToActive() {
        const active = navUl.querySelector("a.active");
        if (active) {
            moveBlob(active);
        } else {
            blob.style.opacity = "0";
            blob.style.width = "0";
        }
    }

    function setActive(link) {
        sectionLinks.forEach(l => l.classList.toggle("active", l === link));
        if (!navUl.matches(":hover")) resetBlobToActive();
    }

    burger.addEventListener("click", () => {
        const open = navUl.classList.toggle("open");
        burger.setAttribute("aria-expanded", String(open));
    });

    allLinks.forEach(link => {
        link.addEventListener("click", closeMenu);
        link.addEventListener("mouseenter", () => moveBlob(link));
        link.addEventListener("focus", () => moveBlob(link));
    });

    nav.querySelectorAll("[data-popup-target]").forEach(btn => btn.addEventListener("click", closeMenu));
    navUl.addEventListener("mouseleave", resetBlobToActive);
    navUl.addEventListener("focusout", resetBlobToActive);

    document.addEventListener("keydown", e => {
        if (e.key === "Escape") closeMenu();
    });

    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            const link = navUl.querySelector(`a[href="#${entry.target.id}"]`);
            if (link) setActive(link);
        });
    }, { rootMargin: "-40% 0px -55% 0px" });

    sectionLinks.forEach(link => {
        const target = document.querySelector(link.getAttribute("href"));
        if (target) observer.observe(target);
    });

    window.addEventListener("scroll", () => {
        const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
        if (atBottom && sectionLinks.length) setActive(sectionLinks[sectionLinks.length - 1]);
    }, { passive: true });

    window.addEventListener("resize", () => {
        if (!isMobile()) closeMenu();
        resetBlobToActive();
    });

    if (sectionLinks.length) setActive(sectionLinks[0]);
    document.fonts.ready.then(resetBlobToActive);
}

function initContactForm() {
    const form = document.getElementById("contact-form");
    const status = document.getElementById("form-status");
    if (!form || !status) return;

    const submitButton = form.querySelector("button[type='submit']");
    let closeTimer = null;

    function setStatus(message, type = "") {
        status.textContent = message;
        status.className = type;
    }

    form.addEventListener("submit", async e => {
        e.preventDefault();
        clearTimeout(closeTimer);
        submitButton.disabled = true;
        setStatus("Envoi en cours...");

        try {
            const response = await fetch(form.action, {
                method: "POST",
                body: new FormData(form),
                headers: { Accept: "application/json" }
            });

            if (!response.ok) throw new Error(`HTTP ${response.status}`);

            setStatus("Merci ! Votre message a bien été envoyé.", "success");
            form.reset();
            closeTimer = setTimeout(() => {
                closePopup();
                setStatus("");
            }, 2500);
        } catch {
            setStatus("Une erreur est survenue. Réessayez ou contactez-moi via LinkedIn.", "error");
        } finally {
            submitButton.disabled = false;
        }
    });
}

function initVeilleSlider() {
    const track = document.querySelector(".veille-track");
    if (!track) return;

    const step = () => {
        const card = track.querySelector(".veille-card");
        const gap = parseFloat(getComputedStyle(track).gap) || 16;
        return card ? card.offsetWidth + gap : 300;
    };

    const scrollTrack = direction => track.scrollBy({ left: direction * step(), behavior: "smooth" });

    document.querySelector(".veille-btn.prev")?.addEventListener("click", () => scrollTrack(-1));
    document.querySelector(".veille-btn.next")?.addEventListener("click", () => scrollTrack(1));
}

function initTheme() {
    const toggle = document.getElementById("theme-toggle");
    if (!toggle) return;

    const root = document.documentElement;

    function updateButton() {
        const isDark = root.classList.contains("dark-mode");
        toggle.textContent = isDark ? "☀️ Mode clair" : "🌙 Mode sombre";
        toggle.setAttribute("aria-label", isDark ? "Activer le mode clair" : "Activer le mode sombre");
    }

    toggle.addEventListener("click", () => {
        const isDark = root.classList.toggle("dark-mode");
        try {
            localStorage.setItem("theme", isDark ? "dark" : "light");
        } catch {
            updateButton();
            return;
        }
        updateButton();
    });

    updateButton();
}
function initReveal() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;

    const items = document.querySelectorAll(".content-section > h2, article, .veille-presentation, .veille-source, .veille-slider");
    const observer = new IntersectionObserver((entries, obs) => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add("visible");
            obs.unobserve(entry.target);
        });
    }, { threshold: 0.1 });

    items.forEach(el => {
        el.classList.add("reveal");
        observer.observe(el);
    });
}

function initBackToTop() {
    const btn = document.querySelector(".back-to-top");
    if (!btn) return;
    const update = () => { btn.hidden = window.scrollY < 600; };
    window.addEventListener("scroll", update, { passive: true });
    update();
}

initBanner();
initNav();
initPopups();
initContactForm();
initVeilleSlider();
initTheme();
initTypewriter().then(initTerminalShell);
initTerminalWindow();
initReveal();
initBackToTop();