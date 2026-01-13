const express = require('express');
const cors = require('cors');
const { ConversationalSearchServiceClient } = require('@google-cloud/discoveryengine').v1beta;
const googleKey = require('./chave.json');

const app = express();
app.use(cors());
app.use(express.json());

const client = new ConversationalSearchServiceClient({
    credentials: {
        client_email: googleKey.client_email,
        private_key: googleKey.private_key,
    },
    projectId: googleKey.project_id,
});

app.post('/api/buscar', async (req, res) => {
    const { busca } = req.body;
    
    const projectNumber = '348936617232';
    const location = 'global';
    const collectionId = 'default_collection';
    const engineId = 'consultor-especialista-b2b_1768171922431';
    const servingConfig = `projects/${projectNumber}/locations/${location}/collections/${collectionId}/engines/${engineId}/servingConfigs/default_search`;

    const request = {
        servingConfig: servingConfig,
        query: { text: busca },
        summarySpec: {
            summaryResultCount: 5,
            modelSpec: { version: 'stable' },
            modelPromptSpec: {
                preamble: `Você é um consultor técnico especialista em eletrodomésticos da Brastemp e Consul. 
                Sua tarefa é analisar os produtos encontrados e escrever um parágrafo detalhado e persuasivo. 
                Fale sobre tecnologia, segurança e praticidade. Use um tom profissional e prestativo.`
            }
        }
    };

    try {
        const [response] = await client.answerQuery(request);
        const searchResults = response.answer?.references || [];
        
        const vitrineIA = searchResults.map((ref) => {
            const structData = ref.chunkInfo?.documentData ? JSON.parse(ref.chunkInfo.documentData) : {};
            
            let imagemURL = "https://via.placeholder.com/150?text=Sem+Imagem";
            if (structData.images && structData.images[0]) {
                imagemURL = structData.images[0].uri || structData.images[0].url || imagemURL;
            }

            return {
                id: structData.id || "N/A",
                nome: structData.title || structData.name || "Produto",
                link: structData.uri || structData.link || "#",
                imagem: imagemURL,
                preco: structData.priceInfo?.price 
                    ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(structData.priceInfo.price)
                    : "Sob consulta",
                motivo_individual: ref.content ? ref.content.substring(0, 160) + "..." : "Peça de reposição original."
            };
        });

        res.json({
            pergunta: busca,
            motivo_geral: response.answer?.answerText || "Não encontrei uma resposta detalhada, mas veja estes produtos:",
            total_produtos: vitrineIA.length,
            produtos: vitrineIA
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: error.message });
    }
});

app.listen(3000, () => console.log('Servidor rodando em http://localhost:3000'));