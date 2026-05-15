// Função para obter o gradiente de cor com base no tipo e valor
function obterGradiente(tipo, valor) { 

    if (tipo === 'temp') { 

        if (valor >= 30) return 'linear-gradient(135deg, #FF4500, #FF8C00)'; // Quente: Vermelho/  Laranja Escuro 

        if (valor <= 15) return 'linear-gradient(135deg, #0000FF, #8A2BE2)'; // Frio: Azul/ Violeta 

        return 'linear-gradient(135deg, #FF9E00, #FFD700)'; // Moderado (padrão) 

    }

    if (tipo === 'chuva' || tipo === 'umidade') { 

        if (valor <= 30) return 'linear-gradient(135deg, #009933, #00CC44)'; // Leve: Verde 

        if (valor <= 70) return 'linear-gradient(135deg, #FFD700, #FF8C00)'; // Moderada: Amarelo/ Laranja 

        return 'linear-gradient(135deg, #FF0000, #FF69B4)'; // Forte: Vermelho/ Rosa 

    }

    return 'linear-gradient(135deg, #3333FF, #9933FF)'; // Vento (padrão Azul/ Roxo) 

}

let map; // Variável global para o mapa Leaflet, permitindo que seja atualizado com novas coordenadas sem criar múltiplos mapas

async function fetchDado(estado, cidade, bairro) {
    // API Nominatim transforma endereço em coordenadas geográficas (latitude e longitude)
    const geoUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(`${bairro},${cidade},${estado}`)}&format=json&limit=1`;
    const geoRes = await fetch(geoUrl);
    const geoDado = await geoRes.json();

    if (!geoDado.length) throw new Error("Localização não encontrada.");
    
    const { lat, lon } = geoDado[0];
    
    // API Open-Meteo busca dados climáticos atuais e previsão para os próximos dias usando as coordenadas obtidas
    const climaUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,precipitation_probability,wind_speed_10m,apparent_temperature&daily=temperature_2m_max,precipitation_probability_max&timezone=auto`;
    const climaRes = await fetch(climaUrl);
    
    return { clima: await climaRes.json(), lat, lon };
}
// Função para atualizar a interface do usuário com os dados climáticos e o mapa
function atualizarUI(data) {
    const { current, daily } = data.clima;
    
    // Torna as seções e os novos títulos visíveis
    document.getElementById('mapaSection').style.display = 'block';
    document.getElementById('mapaTitle').style.display = 'block'; // Mostra o título fora do card
    document.getElementById('resultadoSection').style.display = 'block';
    
    // Atualiza o texto do título do mapa para refletir a cidade pesquisada
    document.getElementById('mapaTitle').innerText = `Mapa de ${document.getElementById('cidade').value}`;

    // Atualiza o Mapa Leaflet com a nova localização
    if (map) map.remove();
    map = L.map('mapa').setView([data.lat, data.lon], 14);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap'
    }).addTo(map);
    L.marker([data.lat, data.lon]).addTo(map);

    // Atualiza o infográfico com os dados climáticos atuais
    document.getElementById('infografico').innerHTML = `
        <div class="info-box" style="background: ${obterGradiente('temp', current.temperature_2m)}">
            <div>
                <h3>Temperatura</h3>
                <div class="valor">${Math.round(current.temperature_2m)}°C</div>
                <div class="label">Sensação: ${Math.round(current.apparent_temperature)}°C</div>
            </div>
            <i data-lucide="thermometer"></i>
        </div>
        <div class="info-box" style="background: ${obterGradiente('umidade', current.relative_humidity_2m)}">
            <div>
                <h3>Umidade</h3>
                <div class="valor">${current.relative_humidity_2m}%</div>
                <div class="label">${current.relative_humidity_2m > 60 ? 'Alta' : 'Normal'}</div>
            </div>
            <i data-lucide="droplets"></i>
        </div>
        <div class="info-box" style="background: ${obterGradiente('chuva', current.precipitation_probability)}">
            <div>
                <h3>Probabilidade de chuva</h3>
                <div class="valor">${current.precipitation_probability}%</div>
                <div class="label">Agora</div>
            </div>
            <i data-lucide="cloud-rain"></i>
        </div>
        <div class="info-box" style="background: ${obterGradiente('vento', current.wind_speed_10m)}">
            <div>
                <h3>Velocidade do vento</h3>
                <div class="valor">${current.wind_speed_10m} km/h</div>
                <div class="label">Direção predominante</div>
            </div>
            <i data-lucide="wind"></i>
        </div>
    `;

// Previsão para os próximos 7 dias (excluindo o dia atual)
const dias = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
let forecastHTML = '';
const proximosDias = daily.time.slice(1, 8);

proximosDias.forEach((time, i) => {
    // i + 1 ajusta o índice para acessar os valores corretos nos arrays de temperatura e chuva
    const indexOriginal = i + 1;
    const data = new Date(time + "T00:00:00");
    
    const diaMes = data.getDate().toString().padStart(2, '0');
    const mes = (data.getMonth() + 1).toString().padStart(2, '0');
    const dataFormatada = `${diaMes}/${mes}`;

    forecastHTML += `
        <div class="dia-column">
            <div class="dia-nome">${dias[data.getDay()]}</div>
            <div class="dia-data" style="font-size: 0.75rem; color: #666; margin-bottom: 8px;">${dataFormatada}</div>
            <div class="temp-val">${Math.round(daily.temperature_2m_max[indexOriginal])}°</div>
            <div class="prob-chuva">${daily.precipitation_probability_max[indexOriginal]}%</div>
        </div>
    `;
});

document.getElementById('previsao').innerHTML = forecastHTML;
    // Recria os ícones do Lucide para garantir que sejam renderizados corretamente após a atualização do conteúdo
    lucide.createIcons();
}

// Adiciona um listener para o envio do formulário, buscando os dados e atualizando a UI de forma assíncrona
document.getElementById('formularioLocalizacao').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button');
    const originalText = btn.innerText;
    
    try {
        btn.innerText = "Buscando...";
        btn.disabled = true;
        
        const data = await fetchDado(
            document.getElementById('estado').value,
            document.getElementById('cidade').value,
            document.getElementById('bairro').value
        );
        atualizarUI(data);
    } catch (err) {
        alert(err.message);
    } finally {
        btn.innerText = originalText;
        btn.disabled = false;
    }
});