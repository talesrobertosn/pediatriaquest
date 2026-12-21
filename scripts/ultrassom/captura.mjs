// Roteiro do capturar_telas.mjs para o ultrassom: espera o ombro montar (a primeira montagem leva de 10 a 60 s,
// mais num navegador sem placa de vídeo) e fotografa o monitor nos quatro modos: tela (ultrassom), ilustração, contorno e juntos.
// No celular, rola até o monitor antes de cada foto. Depois, um corte de nervo e a veia antes e depois da pressão
// (Etapa 2). Para quem não assina, fotografa o convite.
// Uso: node scripts/capturar_telas.mjs /ultrassom[/punho] us-claro --roteiro scripts/ultrassom/captura.mjs [--escuro] [--sem-assinatura]
export default async function (p, foto, tamanho) {
  const convite = await p.locator('.us--porta').count()
  if (convite) {
    await foto('convite', { timeout: 90_000 })
    return
  }
  await p.waitForSelector('.us__espera', { state: 'detached', timeout: 240_000 }).catch(() => {})
  await p.waitForTimeout(2500)
  const celular = tamanho !== 'pc'
  // Etapa A: o tour da primeira vez (só o primeiro passo na foto) e depois fechado, para não cobrir as outras fotos.
  if (await p.locator('.us-tour').count()) {
    await foto('tour', { timeout: 90_000 }).catch(() => {})
    await p.locator('.us-tour__pular').click()
    await p.waitForTimeout(400)
    await p.evaluate(() => window.scrollTo(0, 0))
  }
  // No celular, o 3D com o transdutor fica no alto da página, antes do monitor.
  if (celular) await foto('3d', { timeout: 90_000 }).catch(() => foto('3d', { timeout: 90_000 }))
  const modos = [['tela', 'Ultrassom'], ['anatomia', 'Ilustração'], ['contorno', 'Contorno'], ['juntos', 'Juntos']]
  for (const [sufixo, nome] of modos) {
    await p.getByRole('radio', { name: nome }).click()
    // O corte anatômico vem no quadro seguinte; com WebGL por software o quadro pesa, então espera a marca dele.
    if (sufixo !== 'tela') await p.waitForSelector('.us-monitor__anatomia[data-desenhado]', { state: 'attached', timeout: 60_000 }).catch(() => {})
    await p.waitForTimeout(1500)
    if (celular) {
      await p.locator('.us__monitor').evaluate((el) => el.scrollIntoView({ block: 'start' }))
      await p.waitForTimeout(600)
    }
    if (sufixo === 'anatomia') {
      // Um toque no tendão, logo acima da cabeça do úmero: o nome aparece por cima do corte.
      const caixa = await p.locator('.us-monitor__ultrassom').boundingBox()
      if (caixa) {
        const lado = Math.min(caixa.width, caixa.height)
        await p.mouse.click(caixa.x + caixa.width / 2, caixa.y + (caixa.height - lado) / 2 + lado * 0.58)
        await p.waitForSelector('.us-nome', { timeout: 20_000 }).catch(() => {})
        await p.waitForTimeout(500)
      }
    }
    // Com WebGL por software o quadro ao vivo pesa: a foto ganha mais tempo e uma segunda tentativa.
    await foto(sufixo, { timeout: 90_000 }).catch(() => foto(sufixo, { timeout: 90_000 }))
  }

  // Quiz (04/12/2026): a pergunta e, depois de um toque errado (na pele, no alto da imagem), a marca de onde estava.
  await p.locator('.us-monitor__quiz-botao').click()
  await p.waitForSelector('.us-quiz strong', { timeout: 20_000 }).catch(() => {})
  await p.waitForTimeout(600)
  await foto('quiz', { timeout: 90_000 }).catch(() => foto('quiz', { timeout: 90_000 }))
  {
    const caixa = await p.locator('.us-monitor__ultrassom').boundingBox()
    if (caixa) {
      await p.mouse.click(caixa.x + caixa.width * 0.5, caixa.y + 4)
      await p.waitForSelector('.us-quiz--errado, .us-quiz--certo', { timeout: 20_000 }).catch(() => {})
      await p.waitForTimeout(400)
      await foto('quiz-retorno', { timeout: 90_000 }).catch(() => foto('quiz-retorno', { timeout: 90_000 }))
    }
  }
  await p.locator('.us-monitor__quiz-botao').click()

  // Trilho (04/12/2026): no corte que tem um, leva o controle para perto do fim e fotografa o texto da parada.
  if (await p.locator('.us-trilho input').count()) {
    await p.locator('.us-trilho input').evaluate((el) => {
      const max = Number(el.max), min = Number(el.min)
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
      set.call(el, String(Math.round(min + (max - min) * 0.8)))
      el.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await p.waitForTimeout(2500)
    if (celular) {
      await p.locator('.us__monitor').evaluate((el) => el.scrollIntoView({ block: 'start' }))
      await p.waitForTimeout(400)
    }
    await foto('trilho', { timeout: 90_000 }).catch(() => foto('trilho', { timeout: 90_000 }))
  }

  // Régua (04/12/2026): dois toques na imagem e a distância em mm.
  {
    await p.locator('.us-monitor__medir').click()
    const caixa = await p.locator('.us-monitor__ultrassom').boundingBox()
    if (caixa) {
      const lado = Math.min(caixa.width, caixa.height)
      await p.mouse.click(caixa.x + caixa.width * 0.3, caixa.y + lado * 0.35)
      await p.waitForTimeout(300)
      await p.mouse.click(caixa.x + caixa.width * 0.62, caixa.y + lado * 0.55)
      await p.waitForTimeout(700)
      if (celular) {
        await p.locator('.us__monitor').evaluate((el) => el.scrollIntoView({ block: 'start' }))
        await p.waitForTimeout(400)
      }
      await foto('medir', { timeout: 90_000 }).catch(() => foto('medir', { timeout: 90_000 }))
    }
    await p.locator('.us-monitor__medir').click()
  }

  // Pintar (04/12/2026): em Juntos, só nervos e vasos coloridos sobre o ultrassom; depois volta a pintar tudo.
  for (const nome of ['Tendões e ligamentos', 'Músculos', 'Ossos', 'Órgãos', 'Pele e gordura']) {
    // Cada região só mostra os grupos que tem (a obstetrícia não tem tendões nem nervos).
    const botao = p.locator('.us-pintar button', { hasText: nome })
    if (!(await botao.count())) continue
    await botao.click()
    await p.waitForTimeout(200)
  }
  await p.waitForTimeout(2500)
  await foto('pintar', { timeout: 90_000 }).catch(() => foto('pintar', { timeout: 90_000 }))
  await p.locator('.us-pintar__tudo').click()

  // Etapa A: o desafio com dicas (a barra de proximidade ao vivo) e a nota depois de conferir.
  if (await p.locator('.us-cortes__desafio').count()) {
    await p.locator('.us-cortes__desafio').click()
    await p.waitForSelector('.us-desafio', { timeout: 30_000 }).catch(() => {})
    await p.locator('.us-desafio button', { hasText: 'Dicas' }).click().catch(() => {})
    await p.waitForTimeout(2500)
    if (celular) {
      await p.locator('.us__monitor').evaluate((el) => el.scrollIntoView({ block: 'start' }))
      await p.waitForTimeout(400)
    }
    await foto('desafio', { timeout: 90_000 }).catch(() => foto('desafio', { timeout: 90_000 }))
    await p.locator('.us-desafio__principal', { hasText: 'Conferir' }).click()
    await p.waitForTimeout(600)
    await foto('desafio-nota', { timeout: 90_000 }).catch(() => foto('desafio-nota', { timeout: 90_000 }))
    await p.locator('.us-desafio__sair').click()
    await p.waitForTimeout(300)
  }

  // As outras regiões (04/12/2026): o menu de regiões aberto e, no abdome, a sonda convexa já está nas fotos acima.
  if (!/#\/ultrassom\/?$|#\/ultrassom\/ombro/.test(p.url())) {
    await p.evaluate(() => window.scrollTo(0, 0))
    await p.locator('.us-regioes > button').first().click()
    await p.waitForTimeout(600)
    await foto('menu', { timeout: 90_000 }).catch(() => foto('menu', { timeout: 90_000 }))
    return
  }
  // Etapa 2: um corte de nervo (mediano com a artéria braquial) e a veia que some com a pressão.
  const corte = async (nome) => {
    await p.getByRole('button', { name: nome }).click()
    await p.waitForTimeout(800)
    await p.waitForSelector('.us-monitor__anatomia[data-desenhado]', { state: 'attached', timeout: 60_000 }).catch(() => {})
    await p.waitForTimeout(1500)
  }
  const pressionar = async (valor) => {
    await p.getByRole('tab', { name: 'Transdutor' }).click()
    await p.locator('.us-transdutor .us-faixa input').evaluate((el, v) => {
      const definir = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
      definir.call(el, String(v))
      el.dispatchEvent(new Event('input', { bubbles: true }))
    }, valor)
    await p.waitForTimeout(400)
    await p.waitForSelector('.us-monitor__anatomia[data-desenhado]', { state: 'attached', timeout: 60_000 }).catch(() => {})
    await p.waitForTimeout(1500)
  }
  const aoMonitor = async () => {
    if (!celular) return
    await p.locator('.us__monitor').evaluate((el) => el.scrollIntoView({ block: 'start' }))
    await p.waitForTimeout(600)
  }
  await p.getByRole('radio', { name: 'Juntos' }).click()
  await corte('Nervo mediano e artéria braquial')
  await aoMonitor()
  await foto('nervo', { timeout: 90_000 }).catch(() => foto('nervo', { timeout: 90_000 }))
  await p.getByRole('radio', { name: 'Ilustração' }).click()
  await corte('Vasos e nervos sob o peitoral')
  await aoMonitor()
  await foto('veia-solta', { timeout: 90_000 }).catch(() => foto('veia-solta', { timeout: 90_000 }))
  await pressionar(1)
  if (!celular) await foto('veia-apertada', { timeout: 90_000 }).catch(() => foto('veia-apertada', { timeout: 90_000 }))
  else {
    // No celular, o controle fica abaixo do monitor: uma foto mostra a faixa da pressão, outra o monitor.
    await p.locator('.us__controles').evaluate((el) => el.scrollIntoView({ block: 'end' }))
    await p.waitForTimeout(500)
    await foto('pressao', { timeout: 90_000 }).catch(() => foto('pressao', { timeout: 90_000 }))
    await aoMonitor()
    await foto('veia-apertada', { timeout: 90_000 }).catch(() => foto('veia-apertada', { timeout: 90_000 }))
  }
}
