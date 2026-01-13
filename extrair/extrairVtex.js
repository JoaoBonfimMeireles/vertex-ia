import fs from 'fs';

const BASE_URL = 'https://compradiretaempresas.vtexcommercestable.com.br/api/catalog_system/pub/products/search?ft=';
const BATCH_SIZE = 50; 

async function gerarCatalogoCompleto() {
  const stream = fs.createWriteStream('catalogo_vtex_final.jsonl');
  console.log(">> Iniciando Captura Total do Catálogo ---");

  let de = 0;
  let continuar = true;

  while (continuar) {
    const ate = de + BATCH_SIZE - 1;
    const url = `${BASE_URL}&_from=${de}&_to=${ate}`;
    
    try {
      const res = await fetch(url);
      const dados = await res.json();

      if (!dados || dados.length === 0) {
        console.log(">>> Fim dos dados encontrados na VTEX ---");
        continuar = false;
        break;
      }

      console.log(`>> Processados: ${de} a ${ate} (Itens neste lote: ${dados.length})`);

      dados.forEach(p => {
        const linkOficial = p.link.replace(
          'compradiretaempresas.vtexcommercestable.com.br', 
          'www.compradiretaempresas.com.br'
        );

        const categoriasLimpas = p.categories
          .map(c => c.replace(/\//g, ' > ').trim().replace(/^ > | > $/g, ''))
          .filter(c => c !== "");

        const produto = {
          id: String(p.productId),
          title: p.productName.substring(0, 150),
          categories: categoriasLimpas,
          description: p.description?.replace(/<[^>]*>?/gm, '').substring(0, 5000) || '',
          uri: linkOficial,
          images: [{ uri: p.items?.[0]?.images?.[0]?.imageUrl || '' }],
          priceInfo: {
            price: parseFloat(p.items?.[0]?.sellers?.[0]?.commertialOffer?.Price || 0),
            currencyCode: "BRL"
          },
          attributes: {
            "brand": { "text": [p.brand || 'Brastemp'] }
          },
          languageCode: "pt-br",
          availability: p.items?.[0]?.sellers?.[0]?.commertialOffer?.AvailableQuantity > 0 ? 'IN_STOCK' : 'OUT_OF_STOCK'
        };

        stream.write(JSON.stringify(produto) + '\n');
      });

      de += BATCH_SIZE;

      await new Promise(r => setTimeout(r, 200));

    } catch (err) {
      console.error(`>> Erro no lote ${de}:`, err.message);
      de += BATCH_SIZE; 
    }
  }

  stream.end();
  console.log(">> PROCESSO FINALIZADO!");
  console.log("Verifique o arquivo 'catalogo_vtex_final.jsonl' para ver o total de linhas.");
}

gerarCatalogoCompleto();