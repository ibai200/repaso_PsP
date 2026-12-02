const express = require('express')
const fs = require('node:fs')
const pc = require('picocolors')

const app = express()
const port = 4567

const juegos = require('./BBDD/juegos.json')
const compras = require('./BBDD/compras.json')

app.use(express.json())

app.use((req, res, next) => {
    res.on('finish', () => {
        const status = res.statusCode < 400 ? pc.green(res.statusCode) : pc.red(res.statusCode)
        const url = req.url
        const metodo = pc.bold(pc.cyan(req.method))

        console.log(`[${metodo}] ${url} Estado => ${status}`)
    })
    next()
})

app.get('/api/juegos', (req, res) => {
    res.json(juegos)
})

app.get('/api/juegos/:id', (req, res) => {
    const id = Number(req.params.id)
    const juego = juegos.find(j => j.id === id)

    if (!juego) {
        return res.status(404).json({ error: 'Juego no encontrado' })
    }

    res.json(juego)
})

app.post('/api/juegos', (req, res) => {
    const ultimoId = juegos.length > 0 ? juegos[juegos.length - 1].id : 0
    const nuevoJuego = {
        id: ultimoId + 1,
        titulo: req.body.titulo,
        desarrollador: req.body.desarrollador,
        anio: req.body.anio,
        genero: req.body.genero,
        precio: req.body.precio,
        retirado: false,
        copiasVendidas: 0
    }

    juegos.push(nuevoJuego)

    fs.writeFileSync('./BBDD/juegos.json', JSON.stringify(juegos, null, 2))

    res.status(201).json(nuevoJuego)
})

app.put('/api/juegos/:id', (req, res) => {
    const id = Number(req.params.id)
    const index = juegos.findIndex(j => j.id === id)

    if (index === -1) {
        return res.status(404).json({ error: 'Juego no encontrado' })
    }

    juegos[index] = {
        id: juegos[index].id,
        titulo: req.body.titulo || juegos[index].titulo,
        desarrollador: req.body.desarrollador || juegos[index].desarrollador,
        anio: req.body.anio || juegos[index].anio,
        genero: req.body.genero || juegos[index].genero,
        precio: req.body.precio || juegos[index].precio,
        retirado: juegos[index].retirado,
        copiasVendidas: juegos[index].copiasVendidas
    }

    fs.writeFileSync('./BBDD/juegos.json', JSON.stringify(juegos, null, 2))

    res.json(juegos[index])
})

app.delete('/api/juegos/:id', (req, res) => {
    const id = Number(req.params.id)
    const index = juegos.findIndex(j => j.id === id)

    if (index === -1) {
        return res.status(404).json({ error: 'Juego no encontrado' })
    }

    if (compras.some(j => j.juegoId === juegos[index].id && j.estado === "Activa")) {
        return res.status(409).json({ error: 'El juego tiene una compra en estado Activa' })
    }

    juegos.splice(index, 1)

    fs.writeFileSync('./BBDD/juegos.json', JSON.stringify(juegos, null, 2))

    res.json({ mensaje: 'Juego eliminado correctamente' })
})

app.delete('/api/juegos/titulo/:titulo', (req, res) => {
    const titulo = req.params.titulo
    const index = juegos.findIndex(j => j.titulo === titulo)

    if (index === -1) {
        return res.status(404).json({ error: 'Juego no encontrado' })
    }

    if (compras.some(j => j.juegoId === juegos[index].id && j.estado === "Activa")) {
        return res.status(409).json({ error: 'El juego tiene una compra en estado Activa' })
    }

    juegos.splice(index, 1)

    fs.writeFileSync('./BBDD/juegos.json', JSON.stringify(juegos, null, 2))

    res.json({ mensaje: 'Juego eliminado correctamente' })
})

app.get('/api/compras', (req, res) => {
    res.json(compras)
})

app.get('/api/compras/:titulo', (req, res) => {
    const titulo = req.params.titulo
    const juego = juegos.find(j => j.titulo === titulo)
    
    if (!juego) {
        return res.status(404).json({ error: 'Juego no encontrado'})
    }

    const comprasJuego = compras.filter(c => c.juegoId === juego.id)

    res.json(comprasJuego)
})

app.post('/api/compras', (req, res) => {
    if (!juegos.some(j => j.id === req.body.juegoId)) {
        return res.status(404).json({ error: 'El juego no existe' })
    }

    if (juegos.some(j => j.id === req.body.juegoId && j.retirado === true)) {
        return res.status(409).json({ error: 'El juego esta retirado' })
    }

    if (compras.some(c => c.estado === "Activa" && c.juegoId === req.body.juegoId && c.usuario === req.body.usuario)) {
        return res.status(409).json({ error: 'El usuario ya tiene una compra en estado Activa del juego'})
    }
    
    const nuevaCompra = {
        codigo: 'C' + String(compras.length + 1).padStart(3, '0'),
        juegoId: req.body.juegoId,
        usuario: req.body.usuario,
        fecha: req.body.fecha,
        estado: 'Activa'
    }

    const index = juegos.findIndex(j => j.id === req.body.juegoId)

    juegos[index].copiasVendidas = juegos[index].copiasVendidas + 1
    
    compras.push(nuevaCompra)

    fs.writeFileSync('./BBDD/compras.json', JSON.stringify(compras, null, 2))
    fs.writeFileSync('./BBDD/juegos.json', JSON.stringify(juegos, null, 2))

    res.status(201).json(nuevaCompra)

})

app.put('/api/compras/:codigo/reembolsar', (req, res) => {
    const codigo = req.params.codigo
    const index = compras.findIndex(c => c.codigo === codigo)
    
    if (index === -1) {
        return res.status(404).json({ error: 'Compra no existe' })
    }
    
    if (compras[index].estado === 'Reembolsada') {
        return res.status(409).json({ error: 'La compra ya esta reembolsada' })
    }

    const indexJuego = juegos.findIndex(j => j.id === compras[index].juegoId)
    
    compras[index].estado = 'Reembolsada'

    juegos[indexJuego].copiasVendidas = juegos[indexJuego].copiasVendidas - 1

    fs.writeFileSync('./BBDD/compras.json', JSON.stringify(compras, null, 2))
    fs.writeFileSync('./BBDD/juegos.json', JSON.stringify(juegos, null, 2))

    res.json(compras[index])
})



app.use((req, res) => {
    res.status(404).send(`
        <h1>Error 404</h1>
        <h2>Page Not Found</h2>
        `)
})

app.listen(port, () => {
    console.log(pc.yellow(`Servidor escuchando en http://localhost:${port}`))
})
