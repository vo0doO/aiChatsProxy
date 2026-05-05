var proxy = "";

var urls = [
  // Astral
  "https://docs.astral.sh/",
  "https://cdn.usefathom.com/",
  // zep
  "*.getzep.com",
  // mem0
  "https://docs.mem0.ai/",
  "https://js.intercomcdn.com",
  "https://mango.mem0.ai",
  // openwebui
  "https://openwebui.com/",
  "*.openwebui.com",
  // Modal
  "https://modal.com/",
  //
  "https://adguard-vpn.com/",
  // Atlassian
  "https://atlassian.com/",
  "*.atlassian.com",
  //
  "https://httptoolkit.com/",
  //
  "https://www.canva.com/",
  // linkedin
  "https://linkedin.com/",
  "*.linkedin.com",
  "https://ib.adnxs.com",
  //
  "https://qoder.com/",
  // Onlinesim
  "https://onlinesim.io/",
  "https://onlinesim.space/",
  //
  "https://getoutline.org/",
  //
  "https://amnezia.org",
  //
  "https://allegro.pl/",
  // redis
  "https://redis.io/",
  // coursera
  "https://www.coursera.org/",
  // notebooklm / copilot / gemini
  "https://notebooklm.google/",
  "https://copilot.microsoft.com/",
  "https://gemini.google.com/",
  // openai
  "https://chatgpt.com/",
  "*.chatgpt.com",
  "*.openai.com",
  "https://myip.ru",
  "https://cdn.oaistatic.com",
  "https://openaiapi-site.azureedge.net",
  "https://files.oaiusercontent.com/",
  // swagger
  "https://swagger.io/",
  // medium
  "https://medium.com/",
  "*.medium.com",
  // ebay
  "https://www.ebay.com/",
  // rutracker / 2ip / datacamp
  "https://rutracker.org",
  "https://2ip.ru",
  "https://www.datacamp.com/",
  // claude / anthropic
  "https://claude.ai/",
  "*.claude.com",
  "*.anthropic.com",
  // mongo
  "https://mongodb.com/",
  "*.mongodb.com",
];

var tasks = urls.map((url) => {
  return { url: url, proxy: proxy };
});

function enableProxy(tasks) {
  script = "function FindProxyForURL(url, host) {\n";

  for (var task of tasks) {
    var proxyUrl = new URL(task.proxy);
    var proxyStr = `'PROXY ${proxyUrl.hostname}:${proxyUrl.port}'`;
    var part;

    if (task.url.includes('*')) {
      part =
        `  if (shExpMatch(host, '${task.url}'))\n` +
        `    return ${proxyStr};\n`;
    } else {
      var u = new URL(task.url);
      part =
        `  if (host == '${u.hostname}')\n` +
        `    return ${proxyStr};\n`;
    }
    script += part;
  }

  script += "  return 'DIRECT';\n" + "}";

  var config = {
    mode: "pac_script",
    pacScript: {
      data: script,
    },
  };

  chrome.proxy.settings.set(
    {
      value: config,
      scope: "regular",
    },
    function () { }
  );

  chrome.proxy.settings.get(
    {
      incognito: false,
    },
    function (config) {
      console.log(config);
    }
  );
}

function setOnAuthListener() {
  chrome.webRequest.onAuthRequired.addListener(
    function callbackFn(details, cb) {
      console.log(details.challenger.host);
      var task = tasks.filter(
        (task) => new URL(task.proxy).hostname == details.challenger.host
      )[0];
      var proxy = new URL(task.proxy);
      cb({
        authCredentials: {
          username: proxy.username,
          password: proxy.password,
        },
      });
    },
    {
      urls: ["<all_urls>"],
    },
    ["asyncBlocking"]
  );
}

function disableProxy() {
  try {
    let config = {
      mode: "direct",
    };
    setProxySettings(config);
    return;
  } catch (error) {
    throw error;
  }
}

function getProxySettings() {
  return chrome.proxy.settings.get(
    {
      incognito: false,
    },
    (config) => {
      console.log(`Получен конфиг ${JSON.stringify(config)}`)
      return config;
    }
  );
}

function setProxySettings(config) {
  return chrome.proxy.settings.set({
    value: config,
    scope: "regular"
  }, () => {
    console.log(`Настройки прокси успешно установлены на ${JSON.stringify(config)}`)
  }
  )
}

function redirectToProxyman() {
  const proxymanHost = "192.168.0.164";
  const proxymanPort = "9090";
  try {
    const script = `
    function FindProxyForURL(url, host) {
      return 'PROXY ${proxymanHost}:${proxymanPort}; DIRECT';
    }
  `;

    const config = {
      mode: "pac_script",
      pacScript: {
        data: script,
      },
    };

    setProxySettings(config);
    console.log(`Трафик принудительно перенаправлен на Proxyman (${proxymanHost}:${proxymanPort}).`);
  }
  catch (e) {
    console.error(`ОШИБКА перенаправления на Proxyman ${e}.`)
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.action) {
    case "enable":
      setOnAuthListener();
      enableProxy(tasks);
      break;
    case "disable":
      chrome.webRequest.onAuthRequired.removeListener();
      disableProxy();
      break;
    case "redirectToProxyman":
      chrome.webRequest.onAuthRequired.removeListener();
      redirectToProxyman();
      break;
    case "reload":
      chrome.webRequest.onAuthRequired.removeListener();
      chrome.runtime.reload();
      break;
    default:
      console.warn("Unknown message action:", message.action);
  }
});

setOnAuthListener()