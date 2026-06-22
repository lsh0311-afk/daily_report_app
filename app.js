const MODEL_NAME = 'gpt-4o-mini';

const reportDateInput = document.getElementById('reportDate');
const messengerInput = document.getElementById('messengerInput');
const jiraInput = document.getElementById('jiraInput');
const reportModeText = document.getElementById('reportModeText');
const apiKeyInput = document.getElementById('apiKeyInput');
const apiKeyStatus = document.getElementById('apiKeyStatus');
const summaryTableBody = document.getElementById('summaryTableBody');
const reportBody = document.getElementById('reportBody');
const generatedTime = document.getElementById('generatedTime');

const loadSampleBtn = document.getElementById('loadSampleBtn');
const localSampleBtn = document.getElementById('localSampleBtn');
const generateBtn = document.getElementById('generateBtn');
const saveApiKeyBtn = document.getElementById('saveApiKeyBtn');
const deleteApiKeyBtn = document.getElementById('deleteApiKeyBtn');
const copyBtn = document.getElementById('copyBtn');
const downloadBtn = document.getElementById('downloadBtn');
const resetBtn = document.getElementById('resetBtn');

function setTodayDate() {
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const dd = String(today.getDate()).padStart(2, '0');
  reportDateInput.value = `${yyyy}-${mm}-${dd}`;
}

function updateModeText(text) {
  reportModeText.textContent = text;
}

function updateGeneratedTime() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mi = String(now.getMinutes()).padStart(2, '0');
  generatedTime.textContent = `생성 시각: ${yyyy}-${mm}-${dd} ${hh}:${mi}`;
}

function clearReportOutput() {
  summaryTableBody.innerHTML = '';
  reportBody.textContent = '';
  generatedTime.textContent = '';
}

function updateApiKeyStatus() {
  const savedKey = localStorage.getItem('securex_api_key');
  if (savedKey && savedKey.trim() !== '') {
    apiKeyStatus.textContent = 'API Key 설정됨';
  } else {
    apiKeyStatus.textContent = 'API Key 미설정';
  }
}

function readTextFile(path) {
  return fetch(path)
    .then((response) => {
      if (!response.ok) {
        throw new Error(`${path} 파일을 읽을 수 없습니다.`);
      }
      return response.text();
    });
}

function loadSampleData() {
  Promise.all([
    readTextFile('messenger_chat_sample.txt'),
    readTextFile('jira_task_sample.csv')
  ])
    .then(([messengerText, jiraText]) => {
      messengerInput.value = messengerText;
      jiraInput.value = jiraText;
      reportBody.textContent = '샘플 데이터를 불러왔습니다. 로컬 샘플 보고서 생성 버튼을 눌러 주세요.';
      updateModeText('보고서 생성 방식: 로컬 샘플 생성');
      updateGeneratedTime();
    })
    .catch((error) => {
      reportBody.textContent = `샘플 데이터 로딩 중 오류가 발생했습니다.\n${error.message}`;
      updateModeText('보고서 생성 방식: 로컬 샘플 생성');
      updateGeneratedTime();
    });
}

function parseCsvRows(csvText) {
  const lines = csvText.split(/\r?\n/).filter((line) => line.trim() !== '');
  if (lines.length <= 1) return [];

  const parseLine = (line) => {
    const values = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i += 1) {
      const char = line[i];
      const next = line[i + 1];

      if (char === '"') {
        if (inQuotes && next === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        values.push(current);
        current = '';
      } else {
        current += char;
      }
    }

    values.push(current);
    return values.map((value) => value.trim());
  };

  return lines.slice(1).map((line) => {
    const values = parseLine(line);
    return {
      ticketId: values[0] || '',
      taskType: values[1] || '',
      title: values[2] || '',
      owner: values[3] || '',
      status: values[4] || '',
      priority: values[5] || '',
      dueDate: values[6] || '',
      customer: values[7] || ''
    };
  });
}

function findKeywordLines(text, keywords) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && keywords.some((keyword) => new RegExp(keyword, 'i').test(line)));
}

function generateLocalSampleReport() {
  const dateText = reportDateInput.value || '날짜 미입력';
  const messengerText = messengerInput.value.trim();
  const jiraText = jiraInput.value.trim();

  if (!messengerText && !jiraText) {
    summaryTableBody.innerHTML = '';
    reportBody.textContent = '메신저 내용과 JIRA 데이터를 먼저 불러온 뒤 다시 실행해 주세요.';
    updateModeText('보고서 생성 방식: 로컬 샘플 생성');
    updateGeneratedTime();
    return;
  }

  const jiraRows = parseCsvRows(jiraText || 'ticket_id,task_type,title,owner,status,priority,due_date,customer');
  const completedTasks = jiraRows.filter((row) => row.status === '완료');
  const inProgressTasks = jiraRows.filter((row) => row.status === '진행 중');
  const pendingTasks = jiraRows.filter((row) => row.status === '대기' || row.status === '예정' || row.status === '모니터링');
  const highPriorityTasks = jiraRows.filter((row) => row.priority === 'High');

  const messengerIssueLines = findKeywordLines(messengerText, [
    '인증', '오프라인', '경고', '탐지', '정책', '방화벽', '오류', '실패', '이슈', '확인', '모니터링', '회신', '내일'
  ]);

  const tomorrowItems = [];
  if (messengerText.includes('내일')) {
    tomorrowItems.push('내일 오전까지 정책 매핑과 잔여 단말 점검을 재확인한다.');
  }
  if (messengerIssueLines.length > 0) {
    tomorrowItems.push('메신저에서 언급된 주요 이슈에 대해 담당자별 확인 결과를 정리한다.');
  }
  if (highPriorityTasks.length > 0) {
    tomorrowItems.push('우선순위가 높은 업무의 진행 상태를 다시 검토한다.');
  }

  const summaryRows = [
    {
      type: '완료 업무',
      content: completedTasks.length > 0 ? `${completedTasks[0].title}` : '완료된 업무가 확인되지 않습니다.',
      owner: completedTasks.length > 0 ? completedTasks[0].owner : '추가 확인 필요',
      status: completedTasks.length > 0 ? '완료' : '추가 확인 필요',
      priority: completedTasks.length > 0 ? completedTasks[0].priority || 'Low' : '추가 확인 필요',
      nextAction: completedTasks.length > 0 ? '결과 검토 및 기록 정리' : '완료 항목 재확인'
    },
    {
      type: '진행 중 업무',
      content: inProgressTasks.length > 0 ? `${inProgressTasks[0].title}` : '진행 중인 업무가 없습니다.',
      owner: inProgressTasks.length > 0 ? inProgressTasks[0].owner : '추가 확인 필요',
      status: inProgressTasks.length > 0 ? '진행 중' : '추가 확인 필요',
      priority: inProgressTasks.length > 0 ? inProgressTasks[0].priority || 'Medium' : '추가 확인 필요',
      nextAction: inProgressTasks.length > 0 ? '진행 상태 추적' : '추가 확인 필요'
    },
    {
      type: '지연/이슈 업무',
      content: pendingTasks.length > 0 ? `${pendingTasks[0].title}` : '지연/이슈 업무가 없습니다.',
      owner: pendingTasks.length > 0 ? pendingTasks[0].owner : '추가 확인 필요',
      status: pendingTasks.length > 0 ? (pendingTasks[0].status || '대기') : '추가 확인 필요',
      priority: pendingTasks.length > 0 ? (pendingTasks[0].priority || 'Medium') : '추가 확인 필요',
      nextAction: pendingTasks.length > 0 ? '이슈 해결 후 재상태 점검' : '추가 확인 필요'
    },
    {
      type: '내일 예정 업무',
      content: tomorrowItems.length > 0 ? tomorrowItems[0] : '내일 예정 업무가 없습니다.',
      owner: '담당자별 조율 필요',
      status: '예정',
      priority: highPriorityTasks.length > 0 ? 'High' : 'Medium',
      nextAction: tomorrowItems.length > 0 ? '작업 일정 조정' : '추가 확인 필요'
    },
    {
      type: '지원 필요 업무',
      content: highPriorityTasks.length > 0 ? `${highPriorityTasks[0].title}` : '지원 필요 업무가 없습니다.',
      owner: highPriorityTasks.length > 0 ? highPriorityTasks[0].owner : '추가 확인 필요',
      status: highPriorityTasks.length > 0 ? '대기' : '추가 확인 필요',
      priority: highPriorityTasks.length > 0 ? 'High' : '추가 확인 필요',
      nextAction: highPriorityTasks.length > 0 ? '우선 확인 및 지원' : '추가 확인 필요'
    }
  ];

  summaryTableBody.innerHTML = summaryRows.map((row) => {
    const isHigh = row.priority === 'High';
    return `
      <tr class="${isHigh ? 'high-priority' : ''}">
        <td>${row.type}</td>
        <td>${row.content}</td>
        <td>${row.owner}</td>
        <td>${row.status}</td>
        <td>${row.priority}</td>
        <td>${row.nextAction}</td>
      </tr>
    `;
  }).join('');

  const reportLines = [
    '[일일 업무 요약]',
    `- 작성일: ${dateText}`,
    `- 요약: 메신저와 JIRA 데이터를 종합하면 ${inProgressTasks.length}건의 진행 중 업무와 ${pendingTasks.length}건의 대기/이슈 업무를 확인했습니다.`,
    '',
    '[주요 완료 업무]',
    ...(completedTasks.length > 0
      ? completedTasks.map((row) => `- ${row.ticketId} ${row.title} (${row.owner})`)
      : ['- 완료된 업무가 확인되지 않습니다.']),
    '',
    '[진행 중 업무]',
    ...(inProgressTasks.length > 0
      ? inProgressTasks.map((row) => `- ${row.ticketId} ${row.title} | 담당자: ${row.owner} | 고객사: ${row.customer} | 상태: ${row.status}`)
      : ['- 현재 진행 중인 업무가 없습니다.']),
    '',
    '[지연/이슈 사항]',
    ...(pendingTasks.length > 0
      ? pendingTasks.map((row) => `- ${row.ticketId} ${row.title} | 우선순위: ${row.priority} | 현재 상태: ${row.status}`)
      : ['- 별도 지연 또는 이슈 사항은 확인되지 않습니다.']),
    ...(messengerIssueLines.length > 0 ? [''] : []),
    ...(messengerIssueLines.length > 0 ? messengerIssueLines.slice(0, 5).map((line) => `- 메신저 확인: ${line}`) : []),
    '',
    '[내일 예정 업무]',
    ...(tomorrowItems.length > 0
      ? tomorrowItems.map((item) => `- ${item}`)
      : ['- 내일 수행할 별도 계획이 없습니다.']),
    '',
    '[지원 필요 사항]',
    ...(highPriorityTasks.length > 0
      ? highPriorityTasks.map((row) => `- ${row.ticketId} ${row.title}는 우선 확인이 필요합니다.`)
      : ['- 특별한 지원 요청 사항은 없습니다.']),
    '- 고객 측 회신이 필요한 항목은 담당자가 다시 확인합니다.',
    '- 네트워크/보안 정책 관련 확인이 필요한 경우 정책 담당자와 협조합니다.',
    '',
    '[내부 공유 메모]',
    '- 이 보고서는 OpenAI API Key 없이 실행 가능한 로컬 샘플 보고서입니다.',
    '- 메신저 대화와 JIRA 데이터를 간단히 정리해 업무 흐름을 확인합니다.'
  ];

  reportBody.textContent = reportLines.join('\n');
  updateModeText('보고서 생성 방식: 로컬 샘플 생성');
  updateGeneratedTime();
}

function saveApiKey() {
  const key = apiKeyInput.value.trim();
  if (!key) {
    reportBody.textContent = 'API Key를 입력한 뒤 저장해 주세요.';
    updateModeText('보고서 생성 방식: 로컬 샘플 생성');
    return;
  }

  localStorage.setItem('securex_api_key', key);
  updateApiKeyStatus();
  reportBody.textContent = 'API Key가 저장되었습니다.\nAI 보고서 생성 기능을 사용할 수 있습니다.';
  updateModeText('보고서 생성 방식: 로컬 샘플 생성');
}

function deleteApiKey() {
  localStorage.removeItem('securex_api_key');
  apiKeyInput.value = '';
  updateApiKeyStatus();
  reportBody.textContent = 'API Key가 삭제되었습니다.\nAI 보고서 생성 전 다시 입력해 주세요.';
  updateModeText('보고서 생성 방식: 로컬 샘플 생성');
}

async function generateReport() {
  const savedKey = localStorage.getItem('securex_api_key');

  if (!savedKey || savedKey.trim() === '') {
    reportBody.textContent = 'API Key가 설정되지 않았습니다. 먼저 API Key를 입력해 주세요.';
    updateModeText('보고서 생성 방식: 로컬 샘플 생성');
    return;
  }

  const messengerText = messengerInput.value.trim();
  const jiraText = jiraInput.value.trim();

  if (!messengerText && !jiraText) {
    reportBody.textContent = '메신저 내용과 JIRA 데이터를 먼저 불러온 뒤 AI 보고서를 생성해 주세요.';
    updateModeText('보고서 생성 방식: 로컬 샘플 생성');
    return;
  }

  reportBody.textContent = 'AI 보고서를 생성 중입니다...';
  updateModeText('보고서 생성 방식: AI 보고서 생성');
  updateGeneratedTime();

  try {
    const prompt = `
다음은 SecureX 기술지원팀의 일일 업무보고서 초안 생성용 입력 데이터입니다.
아래 규칙을 반드시 지켜서 한국어로 작성하세요.

1. 보고서 형식은 아래 구조를 정확히 지키세요.
[일일 업무 요약]
[주요 완료 업무]
[진행 중 업무]
[지연/이슈 사항]
[내일 예정 업무]
[지원 필요 사항]
[내부 공유 메모]

2. 팀장에게 공유할 수 있는 깔끔한 업무보고서 톤으로 작성하세요.
3. 입력 데이터에 없는 사실은 추측하지 말고 "추가 확인 필요"라고 표시하세요.
4. 고객명, 계정, IP, 내부 URL, API Key 같은 민감정보가 있으면 그대로 노출하지 말고 "마스킹 필요"라고 표시하세요.
5. 메신저 대화와 JIRA 업무 데이터를 함께 종합해서 요약하세요.
6. 완료 업무, 진행 중 업무, 대기 또는 이슈 업무, 우선순위가 높은 업무, 내일 확인해야 할 업무를 반영하세요.
7. 보고서의 마지막에는 실제 운영에 바로 반영하기 전에 확인해야 할 포인트를 한두 줄로 정리하세요.

[작성일]
${reportDateInput.value || '날짜 미입력'}

[메신저 대화 내용]
${messengerText}

[JIRA 업무 데이터]
${jiraText}
`;

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${savedKey}`
      },
      body: JSON.stringify({
        model: MODEL_NAME,
        temperature: 0.3,
        messages: [
          {
            role: 'system',
            content: '당신은 보안 기술지원팀의 일일 업무보고서를 작성하는 비서입니다. 한국어로만 답하고, 사실 확인이 어려운 내용은 추가 확인 필요라고 표시하세요.'
          },
          {
            role: 'user',
            content: prompt
          }
        ]
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      let userMessage = '보고서 생성 중 문제가 발생했습니다. 입력값과 API Key를 확인해 주세요.';

      if (response.status === 401) {
        userMessage = 'API Key가 유효하지 않습니다.';
      } else if (response.status === 429) {
        userMessage = 'API 호출 한도를 초과했습니다. 잠시 후 다시 시도해 주세요.';
      } else if (response.status >= 500) {
        userMessage = 'OpenAI 서버 오류입니다. 잠시 후 다시 시도해 주세요.';
      }

      reportBody.textContent = userMessage;
      if (errorText) {
        reportBody.textContent += `\n\n상세 확인: ${errorText}`;
      }
      return;
    }

    const data = await response.json();
    const aiReport = data.choices?.[0]?.message?.content?.trim();

    if (!aiReport) {
      reportBody.textContent = 'AI 보고서 생성 결과를 받지 못했습니다. 잠시 후 다시 시도해 주세요.';
      return;
    }

    reportBody.textContent = aiReport;
    updateGeneratedTime();
  } catch (error) {
    reportBody.textContent = '보고서 생성 중 문제가 발생했습니다. 입력값과 API Key를 확인해 주세요.';
  }
}

function buildSummaryText() {
  const rows = Array.from(summaryTableBody.querySelectorAll('tr'));
  return rows.map((row) => {
    const cells = Array.from(row.querySelectorAll('td'));
    return cells.map((cell) => cell.textContent.trim()).join(' | ');
  }).join('\n');
}

function buildReportText() {
  const dateText = reportDateInput.value || '날짜 미입력';
  const summaryText = buildSummaryText();
  const reportText = reportBody.textContent || '';
  const generated = generatedTime.textContent || '';

  return `SecureX 일일 업무보고서\n작성일: ${dateText}\n${generated}\n\n[업무 현황 요약표]\n${summaryText}\n\n[일일 업무보고서 본문]\n${reportText}`;
}

async function copyReport() {
  const reportText = buildReportText();

  if (!reportText.trim()) {
    reportBody.textContent = '복사할 보고서 내용이 없습니다.';
    return;
  }

  try {
    await navigator.clipboard.writeText(reportText);
    reportBody.textContent = `${reportBody.textContent}\n\n[복사 완료] 요약표와 보고서 본문이 모두 클립보드에 저장되었습니다.`;
  } catch (error) {
    reportBody.textContent = `${reportBody.textContent}\n\n[복사 실패] 브라우저의 클립보드 권한을 확인해 주세요.`;
  }
}

function downloadReportAsTxt() {
  const reportText = buildReportText();
  if (!reportText.trim()) {
    reportBody.textContent = '다운로드할 보고서 내용이 없습니다.';
    return;
  }

  const dateText = reportDateInput.value || new Date().toISOString().split('T')[0];
  const fileName = `securex_daily_report_${dateText}.txt`;
  const blob = new Blob([reportText], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

function resetAll() {
  setTodayDate();
  messengerInput.value = '';
  jiraInput.value = '';
  apiKeyInput.value = '';
  summaryTableBody.innerHTML = '';
  reportBody.textContent = '';
  generatedTime.textContent = '';
  updateModeText('보고서 생성 방식: 로컬 샘플 생성');
  updateApiKeyStatus();
}

loadSampleBtn.addEventListener('click', loadSampleData);
localSampleBtn.addEventListener('click', generateLocalSampleReport);
generateBtn.addEventListener('click', generateReport);
saveApiKeyBtn.addEventListener('click', saveApiKey);
deleteApiKeyBtn.addEventListener('click', deleteApiKey);
copyBtn.addEventListener('click', copyReport);
downloadBtn.addEventListener('click', downloadReportAsTxt);
resetBtn.addEventListener('click', resetAll);

setTodayDate();
updateApiKeyStatus();
