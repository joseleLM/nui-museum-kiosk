# NUI Museum Kiosk · Historia natural y dinosaurios

Proyecto de Desarrollo de Interfaces · 2.º DAM. El visitante podrá explorar al menos cuatro piezas con voz, gestos, teclado o ratón y ver sus modelos en realidad aumentada o 3D.

**[Contrato común de los tres módulos](documentacion/contratos.md)** · Consultadlo antes de programar o de pedir cambios a una IA.

| Rol | Responsable y rama | Carpeta | Trabajo |
| --- | --- | --- | --- |
| 1 | Guille · `guille` | [rol-1](rol-1/) | Interfaz, catálogo, eventos y visor AR/3D |
| 2 | Josele · `josele` | [rol-2](rol-2/) | Voz, registro de pruebas y CSV |
| 3 | Charlie · `charlie` | [rol-3](rol-3/) | Cámara, manos y pose |

## Cómo trabajar

Cada uno edita solo su carpeta en su rama y abre una **pull request hacia `main`**. Los cambios al contrato o al README se acuerdan entre los tres. Las carpetas organizan el trabajo, GitHub no restringe la escritura por carpeta.

Clona una vez y sustituye `josele` por tu rama si corresponde.

```powershell
git clone https://github.com/joseleLM/nui-museum-kiosk.git
cd nui-museum-kiosk
git switch josele
```

Para incorporar lo que ya está integrado, guarda tus cambios en un commit y ejecuta desde tu rama:

```powershell
git fetch origin
git merge origin/main
```

## Probar las tres ramas antes de integrar

Desde la raíz, crea una copia de pruebas local en una carpeta nueva. El ejemplo usa lo último que cada persona haya subido a GitHub. Tu carpeta de trabajo queda intacta.

```powershell
git fetch origin
git worktree add --detach ../nui-prueba origin/main
cd ../nui-prueba
git restore --source=origin/guille -- rol-1
git restore --source=origin/josele -- rol-2
git restore --source=origin/charlie -- rol-3
```

Para actualizar la prueba, vuelve a ejecutar `git fetch origin` y los tres `git restore` dentro de `nui-prueba`. Estos comandos sustituyen los cambios locales de esas carpetas en la copia de pruebas. No desarrolles ahí.

Cuando esté implementada la interfaz, abre la carpeta completa en WebStorm y lanza `rol-1/index.html` con el servidor del IDE en Chrome. Usa `localhost` o HTTPS para los permisos. La URL debe permitir acceder también a `rol-2/` y `rol-3/`.

## Entrega

Código modular, memoria de hasta 6 páginas y demo de 5 minutos. No subáis grabaciones, credenciales ni datos personales de las pruebas al repositorio público.

## Aplicación integrada

La entrada principal es `rol-1/index.html`. Desde esa página se cargan el catálogo, la voz
de `rol-2`, la visión de `rol-3`, el registro CSV y los visores 3D/AR.

Abre el proyecto mediante un servidor local, por ejemplo:

```powershell
py -m http.server 8000 --bind 127.0.0.1
```

Después visita http://127.0.0.1:8000/rol-1/. Usa Chrome o Edge en `localhost` o HTTPS
para activar los permisos de cámara y voz.
