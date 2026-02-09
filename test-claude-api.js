#!/usr/bin/env node

/**
 * 测试 Claude API 功能
 * 用法: node test-claude-api.js
 */

const { ProxyAgent, fetch: undiciFetch } = require('undici');
const path = require('path');

// ===== 数据库连接 =====

let db;

function initDatabase() {
  const Database = require('better-sqlite3');
  const dbPath = path.join(__dirname, 'prisma', 'dev.db');
  db = new Database(dbPath, { readonly: true });
  return db;
}

function getFirstAccount() {
  const row = db.prepare('SELECT * FROM Account ORDER BY id ASC LIMIT 1').get();
  return row;
}

// ===== 辅助函数 =====

/**
 * 合并 Set-Cookie 到现有 cookie
 */
function mergeCookies(existingCookie, setCookieHeaders) {
  const cookieMap = new Map();

  // 解析现有 cookies
  existingCookie.split(';').forEach((pair) => {
    const parts = pair.trim().split('=');
    const key = parts[0];
    const value = parts.slice(1).join('=');
    if (key) cookieMap.set(key, value);
  });

  // 合并 Set-Cookie 值
  setCookieHeaders.forEach((setCookie) => {
    const firstPart = setCookie.split(';')[0];
    const parts = firstPart.trim().split('=');
    const key = parts[0];
    const value = parts.slice(1).join('=');
    if (key) cookieMap.set(key, value);
  });

  return Array.from(cookieMap.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

/**
 * 从 headers JSON 提取 UUID
 */
function extractUuidFromHeaders(headersJson) {
  try {
    const headers = JSON.parse(headersJson);
    const cookie = headers.cookie || headers.Cookie || '';
    const match = cookie.match(/lastActiveOrg=([^;]+)/);
    return match ? match[1].trim() : null;
  } catch {
    return null;
  }
}

/**
 * 解析 proxy 字符串
 */
function buildProxyUrl(proxy) {
  const parts = proxy.split(':');
  if (parts.length >= 4) {
    const host = parts[0];
    const port = parts[1];
    const user = parts[2];
    const pass = parts.slice(3).join(':');
    return `http://${encodeURIComponent(user)}:${encodeURIComponent(pass)}@${host}:${port}`;
  }
  if (parts.length === 2) {
    const [host, port] = parts;
    return `http://${host}:${port}`;
  }
  return `http://${proxy}`;
}

/**
 * 请求 Claude Usage API
 */
async function fetchClaudeUsage(uuid, headersJson, proxy) {
  const url = `https://claude.ai/api/organizations/${uuid}/usage`;

  const customHeaders = JSON.parse(headersJson);

  const fetchOptions = {
    method: 'GET',
    headers: {
      referer: 'https://claude.ai/settings/usage',
      'content-type': 'application/json',
      ...customHeaders
    },
    signal: AbortSignal.timeout(15000)
  };

  if (proxy) {
    const proxyUrl = buildProxyUrl(proxy);
    fetchOptions.dispatcher = new ProxyAgent(proxyUrl);
  }

  const res = await undiciFetch(url, fetchOptions);

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Failed to fetch usage for ${uuid}: ${res.status} ${res.statusText}\n${text}`);
  }

  const usage = await res.json();

  // 检查 Set-Cookie 并合并
  const setCookieHeaders = res.headers.getSetCookie?.() ?? [];
  let updatedHeaders;

  if (setCookieHeaders.length > 0) {
    const originalCookie = customHeaders.cookie || customHeaders.Cookie || '';
    const mergedCookie = mergeCookies(originalCookie, setCookieHeaders);

    const updatedHeadersObj = { ...customHeaders };
    if (updatedHeadersObj.cookie) {
      updatedHeadersObj.cookie = mergedCookie;
    } else if (updatedHeadersObj.Cookie) {
      updatedHeadersObj.Cookie = mergedCookie;
    } else {
      updatedHeadersObj.cookie = mergedCookie;
    }

    updatedHeaders = JSON.stringify(updatedHeadersObj);
  }

  return { usage, updatedHeaders, setCookieHeaders };
}

// ===== 测试用例 =====

function testMergeCookies() {
  console.log('\n========== 测试 Cookie 合并 ==========');

  const tests = [
    {
      name: '基本合并',
      existing: 'session=abc123; lastActiveOrg=org-old; foo=bar',
      setCookies: ['session=xyz789; Path=/; HttpOnly'],
      expected: 'session=xyz789; lastActiveOrg=org-old; foo=bar'
    },
    {
      name: '更新多个值',
      existing: 'a=1; b=2; c=3',
      setCookies: ['a=new-a; Path=/', 'c=new-c; Secure'],
      expected: 'a=new-a; b=2; c=new-c'
    },
    {
      name: '添加新值',
      existing: 'old=value',
      setCookies: ['new=added'],
      expected: 'old=value; new=added'
    },
    {
      name: 'Cookie 值包含等号',
      existing: 'token=base64==; id=123',
      setCookies: ['token=newbase64==='],
      expected: 'token=newbase64===; id=123'
    }
  ];

  tests.forEach((test) => {
    const result = mergeCookies(test.existing, test.setCookies);
    const passed = result === test.expected;
    console.log(`\n${passed ? '✅' : '❌'} ${test.name}`);
    console.log(`  输入: ${test.existing}`);
    console.log(`  Set-Cookie: ${test.setCookies.join(', ')}`);
    console.log(`  期望: ${test.expected}`);
    console.log(`  结果: ${result}`);
  });
}

function testExtractUuid() {
  console.log('\n========== 测试 UUID 提取 ==========');

  const tests = [
    {
      name: '标准格式',
      headers: '{"cookie": "session=abc; lastActiveOrg=12345678-1234-1234-1234-123456789abc; foo=bar"}',
      expected: '12345678-1234-1234-1234-123456789abc'
    },
    {
      name: '大写 Cookie 字段',
      headers: '{"Cookie": "lastActiveOrg=test-uuid-456"}',
      expected: 'test-uuid-456'
    },
    {
      name: '没有 lastActiveOrg',
      headers: '{"cookie": "session=abc; other=value"}',
      expected: null
    },
    {
      name: '无效 JSON',
      headers: 'not-json',
      expected: null
    }
  ];

  tests.forEach((test) => {
    const result = extractUuidFromHeaders(test.headers);
    const passed = result === test.expected;
    console.log(`\n${passed ? '✅' : '❌'} ${test.name}`);
    console.log(`  期望: ${test.expected}`);
    console.log(`  结果: ${result}`);
  });
}

function testProxyUrl() {
  console.log('\n========== 测试 Proxy URL 构建 ==========');

  const tests = [
    {
      name: '完整格式（用户名密码）',
      proxy: '127.0.0.1:7890:user:pass',
      expected: 'http://user:pass@127.0.0.1:7890'
    },
    {
      name: '密码包含冒号',
      proxy: 'proxy.com:8080:admin:p@ss:w0rd',
      expected: 'http://admin:p%40ss%3Aw0rd@proxy.com:8080'
    },
    {
      name: '仅主机端口',
      proxy: '192.168.1.1:3128',
      expected: 'http://192.168.1.1:3128'
    }
  ];

  tests.forEach((test) => {
    const result = buildProxyUrl(test.proxy);
    const passed = result === test.expected;
    console.log(`\n${passed ? '✅' : '❌'} ${test.name}`);
    console.log(`  输入: ${test.proxy}`);
    console.log(`  期望: ${test.expected}`);
    console.log(`  结果: ${result}`);
  });
}

async function testRealRequest() {
  console.log('\n========== 测试实际 API 请求 ==========');

  try {
    // 初始化数据库
    console.log('\n🔌 连接数据库...');
    initDatabase();

    // 读取第一条账号记录
    const account = getFirstAccount();

    if (!account) {
      console.log('\n⚠️  数据库中没有账号记录');
      console.log('\n💡 提示: 请先在 Web 界面添加至少一个账号');
      return;
    }

    console.log(`\n📋 使用数据库第一条账号记录:`);
    console.log(`  ID: ${account.id}`);
    console.log(`  名称: ${account.name}`);
    console.log(`  UUID: ${account.uuid}`);
    console.log(`  状态: ${account.status}`);
    if (account.proxy) {
      console.log(`  代理: ${account.proxy.split(':').slice(0, 2).join(':')}`);
    }

    const headersJson = account.headers;
    const proxy = account.proxy || undefined;

    // 提取 UUID
    const uuid = extractUuidFromHeaders(headersJson);
    if (!uuid) {
      console.log('\n❌ 无法从 headers 中提取 UUID（需要 lastActiveOrg）');
      console.log(`   存储的 UUID: ${account.uuid}`);
      console.log(`   Headers: ${headersJson.substring(0, 100)}...`);
      return;
    }

    console.log(`\n📡 正在请求 UUID: ${uuid}`);
    if (proxy) {
      console.log(`🔀 使用代理: ${proxy.split(':').slice(0, 2).join(':')}`);
    }

    const result = await fetchClaudeUsage(uuid, headersJson, proxy);

    console.log('\n✅ 请求成功！');
    console.log('\n📊 用量数据:');
    console.log(JSON.stringify(result.usage, null, 2));

    if (result.setCookieHeaders.length > 0) {
      console.log('\n🍪 响应包含 Set-Cookie:');
      result.setCookieHeaders.forEach((cookie, i) => {
        console.log(`  ${i + 1}. ${cookie.substring(0, 100)}${cookie.length > 100 ? '...' : ''}`);
      });

      if (result.updatedHeaders) {
        console.log('\n✅ Headers 已更新');
        const updatedObj = JSON.parse(result.updatedHeaders);
        const newCookie = updatedObj.cookie || updatedObj.Cookie;
        console.log(`  新 Cookie 长度: ${newCookie.length} 字符`);
        console.log(`  前 150 字符: ${newCookie.substring(0, 150)}...`);

        // 提示：如需自动更新数据库，请运行 Web 应用中的 API
        console.log('\n💾 提示: Headers 已更新，但数据库保持只读');
        console.log('   如需更新数据库中的 headers，可以:');
        console.log('   1. 在 Web 界面点击"刷新"按钮');
        console.log('   2. 等待定时任务自动更新（每5分钟）');
      }
    } else {
      console.log('\n📝 响应未包含 Set-Cookie（headers 无需更新）');
    }

  } catch (error) {
    console.log('\n❌ 请求失败:');
    console.log(`  ${error.message}`);
    if (error.cause) {
      console.log(`  原因: ${error.cause}`);
    }
    if (error.stack) {
      console.log(`\n堆栈:`)
      console.log(error.stack);
    }
  } finally {
    // 关闭数据库连接
    if (db) {
      db.close();
    }
  }
}

// ===== 主函数 =====

async function main() {
  console.log('╔════════════════════════════════════════════╗');
  console.log('║   Claude API 功能测试                      ║');
  console.log('╚════════════════════════════════════════════╝');

  // 运行单元测试
  testMergeCookies();
  testExtractUuid();
  testProxyUrl();

  // 运行实际请求测试
  await testRealRequest();

  console.log('\n========== 测试完成 ==========\n');
}

main().catch(console.error);
