const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const save = (key, value) => { try { localStorage.setItem(key, value); } catch { /* storage blocked */ } };

// Builds an element. Text is always set as text, never as HTML.
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function replay(node, className) {
  node.classList.remove(className);
  void node.offsetWidth; // restart the CSS animation
  node.classList.add(className);
}

let visitorName = "";

/* ---------- Colours and dark mode ---------- */
{
  const swatches = [...document.querySelectorAll('input[name="palette"]')];
  const current = swatches.find((input) => input.value === root.dataset.palette) ?? swatches[0];
  current.checked = true;
  root.dataset.palette = current.value;
  swatches.forEach((input) => input.addEventListener("change", () => {
    root.dataset.palette = input.value;
    save("palette", input.value);
    replay($("buddy"), "hop");
  }));

  const system = matchMedia("(prefers-color-scheme: dark)");
  const isDark = () => (root.dataset.mode ? root.dataset.mode === "dark" : system.matches);
  const label = () => { $("mode").textContent = isDark() ? "Light" : "Dark"; };
  $("mode").addEventListener("click", () => {
    root.dataset.mode = isDark() ? "light" : "dark";
    save("mode", root.dataset.mode);
    label();
  });
  system.addEventListener("change", label);
  label();
}

/* ---------- The server's eyes follow the visitor ---------- */
{
  const buddy = $("buddy");
  const pupils = [...buddy.querySelectorAll(".pupil")];
  const eyes = [...buddy.querySelectorAll(".white")];

  const lookAt = (x, y) => {
    eyes.forEach((eye, i) => {
      const box = eye.getBoundingClientRect();
      const dx = x - (box.left + box.width / 2);
      const dy = y - (box.top + box.height / 2);
      const distance = Math.hypot(dx, dy) || 1;
      const reach = Math.min(11, distance / 12);
      pupils[i].style.transform = `translate(${(dx / distance) * reach}px, ${(dy / distance) * reach}px)`;
    });
  };

  addEventListener("pointermove", (event) => lookAt(event.clientX, event.clientY), { passive: true });
  addEventListener("pointerdown", (event) => lookAt(event.clientX, event.clientY), { passive: true });
  // Keyboard visitors get eye contact too.
  addEventListener("focusin", (event) => {
    const box = event.target.getBoundingClientRect();
    lookAt(box.left + box.width / 2, box.top + box.height / 2);
  });
}

/* ---------- Chat: prewritten answers matched by keyword ---------- */
const chat = (() => {
  const log = $("log");
  const EMAIL = { text: "Write to Sumit", href: "#contact" };

  // First match wins, so specific topics come before general ones.
  const TOPICS = [
    [/salary|ctc|\bpay\b|notice period|availab|join/i, "That isn't something I know. Sumit can tell you directly.", EMAIL],
    [/crm|approv|audit/i, "Sumit built REST services, approval flows and the audit trail for the MCDP CRM. You can try a small version of the approval flow yourself.", { text: "Try the approval demo", href: "#try" }],
    [/attend|punch|\bhr\b/i, "The attendance module turns raw punches into daily status. Sumit developed the status engine, the CSV import and correction with rollback.", { text: "Open the project", href: "#attendance" }],
    [/berger|incentive|scheme|dealer/i, "Sumit supports the incentive portal for Berger Paints India. It holds 2,720 schemes, from creation to payout.", { text: "Open the project", href: "#incentives" }],
    [/kirloskar|warranty|claim/i, "Sumit supports the warranty claim system for Kirloskar Oil Engines, which has a reviewer and four approver levels.", { text: "Open the project", href: "#warranty" }],
    [/project|portfolio|built|work on/i, "Four systems: a CRM, an attendance module, a dealer incentive portal and a warranty claim system.", { text: "See the projects", href: "#projects" }],
    [/fast|perform|optimi|slow/i, "Sumit cut API response times by 90% by tuning Oracle queries and Hibernate fetching.", { text: "See the experience", href: "#experience" }],
    [/secur|jwt|\brole|auth/i, "Sumit has designed and secured 100+ REST APIs with Spring Security, JWT and role-based access.", { text: "See the skills", href: "#match" }],
    [/test|junit|mockito/i, "Unit tests with JUnit 5 and Mockito, and API testing with Postman.", { text: "See the skills", href: "#match" }],
    [/skill|stack|tech|java|spring|oracle|sql|hibernate|know/i, "Mainly Java 8 and 17, Spring Boot, Spring Security, Hibernate and Oracle. You can check them against your job.", { text: "Check the match", href: "#match" }],
    [/experience|years|company|omfys|career|current/i, "2+ years. Sumit has been a Java Developer at OMFYS Technologies in Pune since November 2024.", { text: "See the experience", href: "#experience" }],
    [/educat|degree|college|universit|study/i, "A Bachelor of Engineering from Pune University, 2019 to 2022.", { text: "See the experience", href: "#experience" }],
    [/where|location|city|pune|based|relocat|remote/i, "Sumit is based in Pune, Maharashtra. For remote work or relocation, please ask directly.", EMAIL],
    [/language|speak|hindi|marathi|english/i, "English, Hindi and Marathi."],
    [/hiring|recruit|vacanc|interview|\bjob\b|\brole for\b/i, "Good to hear. Paste your job description and I'll check it against Sumit's resume.", { text: "Check the match", href: "#match" }],
    [/contact|email|phone|call|hire|reach|resume|\bcv\b/i, "Email is the best way. There's a short form at the bottom of the page.", EMAIL],
    [/thank/i, "You're welcome. Look around, and poke me if you get bored."],
    [/^(hi|hello|hey|namaste|namaskar)\b/i, "Hello! What's your name? Type “I'm” and then your name."],
  ];

  function say(text, link, mine = false) {
    const bubble = el("p", { className: mine ? "bubble me" : "bubble" }, text);
    if (link) bubble.append(el("a", { href: link.href, textContent: link.text }));
    log.append(bubble);
    log.scrollTop = log.scrollHeight;
  }

  function setName(name) {
    visitorName = name;
    $("hello").textContent = `Hi ${name},`;
    if (!$("from").value) $("from").value = name;
  }

  function answer(question) {
    const intro = question.match(/^\s*(?:(?:hi|hello|hey)[\s,!.]*)?(?:i['’]?m|i am|my name is|call me)\s+([\p{L}'’-]{2,20})[\s.!]*$/iu);
    if (intro && !/^(hiring|looking|interested|recruiting|sorry|good|fine|here|ok|okay|not|just)$/i.test(intro[1])) {
      const name = intro[1][0].toUpperCase() + intro[1].slice(1);
      setName(name);
      return [`Nice to meet you, ${name}. I've put your name at the top of the page. What would you like to know about Sumit?`];
    }
    const topic = TOPICS.find(([pattern]) => pattern.test(question.trim()));
    return topic ? topic.slice(1) : ["I only know what's on Sumit's resume: skills, projects, experience and location. For anything else, ask Sumit.", EMAIL];
  }

  function ask(question) {
    say(question, null, true);
    const [text, link] = answer(question);
    setTimeout(() => { say(text, link); replay($("buddy"), "hop"); }, reducedMotion.matches ? 0 : 450);
  }

  ["What does Sumit work with?", "Which projects?", "Where is Sumit based?"].forEach((question) => {
    const button = el("button", { type: "button", textContent: question });
    button.addEventListener("click", () => ask(question));
    $("suggest").append(button);
  });

  $("ask").addEventListener("submit", (event) => {
    event.preventDefault();
    const question = $("question").value.trim();
    if (!question) return;
    $("question").value = "";
    ask(question);
  });

  const pokes = ["That tickles. All my lights are green.", "I'm running fine. Ask me about Sumit's projects.", "Still here. Servers don't take breaks."];
  let poke = 0;
  $("buddy").addEventListener("click", () => {
    replay($("buddy"), "hop");
    say(pokes[poke++ % pokes.length]);
  });

  say("Hello! I'm Sumit's server. Ask me anything about Sumit's work, or tell me your name by typing “I'm” and then your name.");
  return { say };
})();

/* ---------- Highlights chosen for the visitor ---------- */
{
  const PICKS = {
    hiring: [
      ["100+ REST APIs, designed and secured", "Spring Security, JWT and role-based access, for enterprise clients."],
      ["90% faster responses", "From tuning Oracle queries and Hibernate fetching."],
      ["2+ years in Java", "Now a Java Developer at OMFYS Technologies, Pune."],
      ["Check me against your job description", "Paste it in and see what matches, and what doesn't.", { text: "Open the skill check", href: "#match" }],
    ],
    developer: [
      ["One correlation id for every change", "In the CRM, each lifecycle change updates the record, adds an event and writes audit entries together."],
      ["All or nothing", "Attendance CSV imports are previewed, validated, then committed as one batch."],
      ["Tested", "JUnit 5 and Mockito for units, Postman for APIs, and peer code reviews."],
      ["Try to break the approval flow", "Approve an order with the wrong role and see what comes back.", { text: "Open the demo", href: "#try" }],
    ],
    client: [
      ["The right person approves, every time", "I've built approval flows with submit, reject, resubmit and escalation."],
      ["Nothing goes missing", "Changes are recorded with the old value, new value, user and reason."],
      ["Your data comes along", "Bulk import from Excel and CSV files."],
      ["Support after launch", "I've resolved 20+ production issues and supported live systems for Berger Paints and Kirloskar.", { text: "See those projects", href: "#projects" }],
    ],
  };
  const buttons = [...$("choices").children];

  function choose(visitor) {
    buttons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.visitor === visitor)));
    $("bento").replaceChildren(...PICKS[visitor].map(([title, text, link]) => {
      const body = el("p", {}, text);
      if (link) body.append(" ", el("a", { href: link.href, textContent: link.text }));
      return el("article", { className: "tile" }, el("h3", { textContent: title }), body);
    }));
  }
  buttons.forEach((button) => button.addEventListener("click", () => choose(button.dataset.visitor)));
  choose("hiring");
}

/* ---------- Projects ---------- */
{
  const panels = [...$("panels").children];
  let run = 0;

  async function playFlow(panel) {
    const current = ++run;
    const steps = [...panel.querySelectorAll(".flow li")];
    steps.forEach((step) => step.classList.remove("on"));
    for (const step of steps) {
      if (!reducedMotion.matches) await wait(280);
      if (current !== run) return; // another project was opened
      step.classList.add("on");
    }
  }

  function open(panel) {
    panels.forEach((other) => {
      other.classList.toggle("open", other === panel);
      other.querySelector("h3 button").setAttribute("aria-expanded", String(other === panel));
    });
    playFlow(panel);
  }

  panels.forEach((panel) => panel.querySelector("h3 button").addEventListener("click", () => open(panel)));

  // Links such as #warranty open that project before the browser scrolls to it.
  const fromHash = (hash) => panels.find((panel) => `#${panel.id}` === hash);
  document.addEventListener("click", (event) => {
    const panel = fromHash(event.target.closest?.("a")?.hash);
    if (panel) open(panel);
  });
  open(fromHash(location.hash) ?? panels[0]);

  // Replay when the section first comes into view.
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    playFlow(panels.find((panel) => panel.classList.contains("open")));
  }, { rootMargin: "0px 0px -35% 0px" });
  observer.observe($("panels"));
}

/* ---------- Order approval demo ---------- */
{
  const REP = "Sales Representative";
  const HEAD = "Sales Head";
  const NEXT = {
    Draft: [["Submit", REP, "Pending", "Submitted. Now it needs a Sales Head."]],
    Pending: [
      ["Approve", HEAD, "Approved", "Approved. Nicely done."],
      ["Reject", HEAD, "Rejected", "Rejected. The Sales Representative can resubmit it."],
    ],
    Rejected: [["Resubmit", REP, "Pending", "Resubmitted. It needs a Sales Head again."]],
    Approved: [["Start again"]],
  };
  const role = () => document.querySelector('input[name="role"]:checked').value;
  const who = () => (visitorName ? `${visitorName} (${role()})` : role());

  function record(text, denied = false) {
    const now = new Date();
    $("audit").prepend(el("li", {},
      el("time", { dateTime: now.toISOString(), textContent: now.toLocaleTimeString("en-GB") }),
      el("span", { textContent: text, className: denied ? "denied" : "" })));
    $("audit").scrollTop = 0;
  }
  function message(text, error = false) {
    $("order-message").textContent = text;
    $("order-message").classList.toggle("error", error);
  }
  function setState(state) {
    $("stamp").textContent = state;
    $("stamp").dataset.state = state;
    replay($("stamp"), "hit");
    $("order-actions").replaceChildren(...NEXT[state].map(([name, allowed, next, done], i) => {
      const button = el("button", { type: "button", className: i ? "button second" : "button", textContent: name });
      button.addEventListener("click", () => {
        if (!next) {
          reset();
        } else if (role() !== allowed) {
          message(`403 Forbidden: only a ${allowed} can do that. Switch role and try again.`, true);
          record(`${who()} was denied: ${name.toLowerCase()}`, true);
          return;
        } else {
          setState(next);
          record(`${who()}: ${state} → ${next}`);
          message(done);
        }
        $("order-actions").firstElementChild.focus({ preventScroll: true });
      });
      return button;
    }));
  }
  function reset() {
    document.querySelector(`input[name="role"][value="${REP}"]`).checked = true;
    $("audit").replaceChildren();
    setState("Draft");
    record("Order created");
    message("This order is a draft. Submit it for approval.");
  }
  reset();
}

/* ---------- Skill check ---------- */
{
  // [name, pattern]. Edit these lists when the resume changes.
  const HAVE = [
    ["Java", /\bjava\b(?!\s*script)/i], ["Spring Boot", /spring\s*boot/i], ["Spring MVC", /spring\s*mvc|\bmvc\b/i],
    ["Spring Security", /spring\s*security/i], ["Hibernate / JPA", /hibernate|\bjpa\b/i], ["REST APIs", /\brest(ful)?\b|\bapis?\b/i],
    ["Microservices", /micro-?\s?services?/i], ["JWT", /\bjwt\b/i], ["Role-based access", /\brbac\b|role[- ]based/i],
    ["Oracle", /\boracle\b/i], ["MySQL", /\bmysql\b/i], ["PL/SQL", /pl\/?sql/i], ["SQL", /(?<!pl\/|no)\bsql\b/i],
    ["JavaScript", /javascript|\bjs\b/i], ["JSP / Servlet", /\bjsp\b|servlet/i], ["HTML / CSS", /\bhtml5?\b|\bcss3?\b/i],
    ["Bootstrap", /bootstrap/i], ["jQuery / AJAX", /jquery|\bajax\b/i], ["JUnit", /junit/i], ["Mockito", /mockito/i],
    ["Postman", /postman/i], ["Git", /\bgit(hub)?\b/i], ["Jenkins / CI/CD", /jenkins|ci\s*\/\s*cd/i], ["Maven", /\bmaven\b/i],
    ["JIRA", /\bjira\b/i], ["Tomcat", /tomcat/i], ["Agile", /\bagile\b|scrum/i], ["Design patterns", /design patterns?/i],
    ["Docker (familiar)", /docker/i], ["AWS (familiar)", /\baws\b/i],
  ];
  const NOT_LISTED = [
    ["React (worked alongside React developers)", /\breact(\.?js)?\b/i], ["Angular", /\bangular\b/i], ["Vue", /\bvue\b/i],
    ["TypeScript", /typescript/i], ["Node.js", /\bnode(\.?js)?\b/i], ["Python", /\bpython\b/i], ["Kotlin", /\bkotlin\b/i],
    ["Go", /\bgolang\b/i], ["C#/.NET", /c#|\.net\b/i], ["PHP", /\bphp\b/i], ["Kafka", /\bkafka\b/i], ["RabbitMQ", /rabbitmq/i],
    ["Redis", /\bredis\b/i], ["MongoDB", /mongo/i], ["PostgreSQL", /postgres/i], ["SQL Server", /sql server/i], ["Cassandra", /cassandra/i],
    ["Elasticsearch", /elastic\s?search/i], ["GraphQL", /graphql/i], ["Kubernetes", /kubernetes|\bk8s\b/i],
    ["Azure", /\bazure\b/i], ["Google Cloud", /\bgcp\b|google cloud/i], ["Terraform", /terraform/i], ["Gradle", /\bgradle\b/i],
  ];
  const result = $("match-result");
  const find = (list, text) => list.filter(([, pattern]) => pattern.test(text)).map(([name]) => name);
  const chips = (names, className) => el("ul", { className }, ...names.map((name) => el("li", { textContent: name })));

  function check() {
    const text = $("needs").value;
    const have = find(HAVE, text);
    const missing = find(NOT_LISTED, text);
    const total = have.length + missing.length;
    if (!total) {
      result.replaceChildren(el("p", { textContent: "I couldn't find any skills I recognise in that text. Try listing them, for example: Java, Spring Boot, Oracle." }));
      return;
    }
    const parts = [el("h3", { textContent: `${have.length} of ${total} on my resume` })];
    if (have.length) parts.push(el("h4", { textContent: "On my resume" }), chips(have, "chips"));
    if (missing.length) parts.push(el("h4", { textContent: "Not on my resume" }), chips(missing, "chips missing"));
    if (have.length) {
      const write = el("a", { className: "button", href: "#contact", textContent: "Write to me about this job" });
      write.addEventListener("click", () => {
        if (!$("message").value) $("message").value = `Hi Sumit,\n\nI have a role that uses ${have.join(", ")}. Would you like to talk?`;
      });
      parts.push(write);
    }
    result.replaceChildren(...parts);
  }

  $("match-form").addEventListener("submit", (event) => { event.preventDefault(); check(); });
  $("sample").addEventListener("click", () => {
    $("needs").value = "Backend developer with Java 17, Spring Boot, Hibernate, REST APIs, Oracle and JUnit. Kafka and Kubernetes are a plus.";
    check();
  });
}

/* ---------- Contact form: opens the visitor's own email app ---------- */
$("mail").addEventListener("submit", (event) => {
  event.preventDefault();
  const name = $("from").value.trim();
  const subject = name ? `Message from ${name}` : "Message from your portfolio";
  const body = $("message").value.trim() + (name ? `\n\n${name}` : "");
  location.href = `mailto:sumit.gaikwad.9071@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
});
