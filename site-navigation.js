(() => {
  if (window.__mylaSiteNavigationInstalled) return;
  window.__mylaSiteNavigationInstalled = true;

  const isShellPath = (pathname) => {
    const withoutIndex = pathname.endsWith("/index.html")
      ? pathname.slice(0, -11)
      : pathname;
    const path = withoutIndex.length > 1 && withoutIndex.endsWith("/")
      ? withoutIndex.slice(0, -1)
      : withoutIndex;
    return new Set([
      "", "/", "/en", "/projects", "/blog", "/videos", "/privacy",
      "/en/projects", "/en/blog", "/en/videos", "/en/privacy"
    ]).has(path);
  };

  const shellPage = (doc) =>
    doc.body?.dataset.siteShellPage === "true" &&
    doc.querySelector("[data-site-content]") &&
    doc.querySelector("[data-site-shell='header']") &&
    doc.querySelector("[data-site-shell='footer']");

  const syncMeta = (doc) => {
    const selectors = [
      'meta[name="description"]',
      'meta[property="og:title"]',
      'meta[property="og:description"]',
      'meta[property="og:url"]',
      'meta[name="twitter:title"]',
      'meta[name="twitter:description"]',
      'link[rel="canonical"]'
    ];
    for (const selector of selectors) {
      const current = document.head.querySelector(selector);
      const next = doc.head.querySelector(selector);
      if (current && next) {
        for (const attr of next.attributes) current.setAttribute(attr.name, attr.value);
      } else if (current && !next) {
        current.remove();
      } else if (!current && next) {
        document.head.append(next.cloneNode(true));
      }
    }
  };

  const initializePageBits = () => {
    const image = document.getElementById("about-photo");
    const placeholder = document.getElementById("photo-placeholder");
    if (!image || !placeholder) return;
    const reveal = () => {
      image.classList.add("is-loaded");
      placeholder.hidden = true;
    };
    if (image.complete && image.naturalWidth > 0) reveal();
    else image.addEventListener("load", reveal, { once: true });
  };

  const transitionTo = async (url, { push = true, scroll = 0 } = {}) => {
    const currentMain = document.querySelector("[data-site-content]");
    if (!currentMain) {
      window.location.assign(url.href);
      return;
    }

    try {
      const response = await fetch(url.href, {
        headers: { "X-Requested-With": "myla-site-navigation" },
        credentials: "same-origin"
      });
      if (!response.ok) throw new Error("Page request failed");
      const html = await response.text();
      const nextDoc = new DOMParser().parseFromString(html, "text/html");
      if (!shellPage(nextDoc)) {
        window.location.assign(url.href);
        return;
      }

      if (push) {
        history.replaceState(
          { ...(history.state || {}), siteScrollY: window.scrollY },
          "",
          window.location.href
        );
        history.pushState({ siteScrollY: 0 }, "", url.href);
      }

      const nextStyle = nextDoc.head.querySelector("style");
      const currentStyle = document.head.querySelector("style");
      if (nextStyle && currentStyle) currentStyle.replaceWith(nextStyle.cloneNode(true));

      const nextMain = nextDoc.querySelector("[data-site-content]");
      const nextLocation = nextDoc.querySelector(".current-location");
      const currentLocation = document.querySelector(".current-location");
      if (nextLocation && currentLocation) currentLocation.textContent = nextLocation.textContent;

      currentMain.replaceWith(document.importNode(nextMain, true));
      document.title = nextDoc.title;
      document.documentElement.lang = nextDoc.documentElement.lang || document.documentElement.lang;
      document.body.className = nextDoc.body.className;
      syncMeta(nextDoc);

      let base = document.head.querySelector("base[data-site-navigation-base]");
      if (!base) {
        base = document.createElement("base");
        base.dataset.siteNavigationBase = "true";
        document.head.prepend(base);
      }
      base.href = url.href;

      window.scrollTo(0, scroll);
      document.querySelector("[data-site-content]")?.focus({ preventScroll: true });
      initializePageBits();
    } catch {
      window.location.assign(url.href);
    }
  };

  document.addEventListener("click", (event) => {
    const link = event.target.closest?.("a[href]");
    const menu = link?.closest(".project-menu");
    if (!event.defaultPrevented && menu && link === menu.querySelector(":scope > a") &&
        matchMedia("(hover: none)").matches && !menu.classList.contains("open")) {
      event.preventDefault();
      menu.classList.add("open");
      link.setAttribute("aria-expanded", "true");
      return;
    }
    if (!menu) {
      document.querySelectorAll(".project-menu.open").forEach((openMenu) => {
        openMenu.classList.remove("open");
        openMenu.querySelector(":scope > a")?.setAttribute("aria-expanded", "false");
      });
    }
    if (event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!link || link.target && link.target !== "_self" || link.hasAttribute("download")) return;
    const url = new URL(link.href, window.location.href);
    if (url.origin !== window.location.origin || url.hash && url.pathname === window.location.pathname) return;
    if (!isShellPath(url.pathname) || !isShellPath(window.location.pathname)) return;
    const currentLanguage = window.location.pathname.startsWith("/en/") ||
      window.location.pathname === "/en" ? "en" : "ko";
    const nextLanguage = url.pathname.startsWith("/en/") ||
      url.pathname === "/en" ? "en" : "ko";
    if (currentLanguage !== nextLanguage) return;

    event.preventDefault();
    transitionTo(url);
  });

  window.addEventListener("popstate", (event) => {
    if (!isShellPath(window.location.pathname)) {
      window.location.reload();
      return;
    }
    const url = new URL(window.location.href);
    transitionTo(url, { push: false, scroll: event.state?.siteScrollY || 0 });
  });

  initializePageBits();
})();