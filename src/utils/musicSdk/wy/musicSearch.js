import { httpFetch } from '../../request'
import { sizeFormate, formatPlayTime } from '../../index'
import { eapiRequest } from './utils/index'
import settingState from '@/store/setting/state'
import musicDetailApi from './musicDetail'
import { eapi } from './utils/crypto'

const NETEASE_SONG_ID_RXP = /(?:https?:\/\/)?(?:y\.)?music\.163\.com\/(?:m\/)?song\?id=(\d+)/i

const safeDecode = value => {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

const extractSongId = value => {
  if (!value) return null
  const text = safeDecode(value)
  const match = text.match(NETEASE_SONG_ID_RXP) || value.match(NETEASE_SONG_ID_RXP)
  return match ? match[1] : null
}

const getFirstSerpApiSongId = result => {
  const list = Array.isArray(result?.organic_results) ? result.organic_results : []
  for (const item of list) {
    const songId = extractSongId(item.link) || extractSongId(item.redirect_link)
    if (songId) return songId
  }
  return null
}

const uniqueListBySongId = list => {
  const ids = new Set()
  return list.filter(item => {
    const id = String(item.songmid || item.meta?.songId || item.id || '')
    if (!id || ids.has(id)) return false
    ids.add(id)
    return true
  })
}

export default {
  limit: 30,
  total: 0,
  page: 0,
  allPage: 1,

  musicSearch(str, page, limit) {
    // Keep this request local: shared eapiRequest is used by other platform features.
    const searchRequest = httpFetch('https://interface.music.163.com/eapi/cloudsearch/pc', {
      method: 'post',
      headers: {
        'User-Agent': 'Mozilla/5.0',
        origin: 'https://music.163.com',
        referer: 'https://music.163.com/',
      },
      timeout: 15000,
      form: eapi('/api/cloudsearch/pc', {
        s: str,
        type: 1,
        offset: limit * (page - 1),
        total: page === 1,
        limit,
      }),
    })
    return searchRequest.promise.then(({ body }) => body)
  },

  async searchBySerpApi(str) {
    const apiKey = settingState.setting['common.wy_serpapi_key']?.trim()
    if (!apiKey) return []

    try {
      const query = `${str} site:music.163.com`
      const requestObj = httpFetch(
        `https://serpapi.com/search.json?engine=google&google_domain=google.com&hl=zh-cn&num=10&q=${encodeURIComponent(query)}&api_key=${encodeURIComponent(apiKey)}`,
        { method: 'get', timeout: 20000 }
      )
      const { body, statusCode } = await requestObj.promise
      if (statusCode !== 200) throw new Error(`SerpApi status ${statusCode}`)

      const songId = getFirstSerpApiSongId(body)
      if (!songId) return []

      const detail = await musicDetailApi.getList([songId])
      return detail?.list || []
    } catch (error) {
      console.log('wy serpapi search failed:', error.message)
      return []
    }
  },

  getSinger(singers) {
    return (Array.isArray(singers) ? singers : []).map((singer) => singer.name).join('、')
  },

  handleResult(rawList) {
    if (!Array.isArray(rawList)) return [];

    return rawList.map(item => item?.baseInfo?.simpleSongData ?? item)
      .filter(item => item?.id != null && typeof item.name === 'string')
      .map(item => {
        // Both legacy resource wrappers and cloudsearch song objects are accepted.

        const types = [];
        const _types = {};
        let size;

        if (item.hr) {
          size = sizeFormate(item.hr.size);
          types.push({ type: 'hires', size });
          _types.hires = { size };
        }
        if (item.sq) {
          size = sizeFormate(item.sq.size);
          types.push({ type: 'flac', size });
          _types.flac = { size };
        }
        if (item.h) {
          size = sizeFormate(item.h.size);
          types.push({ type: '320k', size });
          _types['320k'] = { size };
        }
        if (item.m && !_types['128k']) {
          size = sizeFormate(item.m.size);
          types.push({ type: '128k', size });
          _types['128k'] = { size };
        }
        if (item.l && !_types['128k']) {
          size = sizeFormate(item.l.size);
          types.push({ type: '128k', size });
          _types['128k'] = { size };
        }
        types.reverse();

        return {
          singer: this.getSinger(item.ar ?? item.artists),
          artists: item.ar ?? item.artists ?? [],
          name: item.name,
          fee: item.fee,
          alias: item.alia && item.alia.length ? item.alia[0] : '',
          albumName: (item.al ?? item.album)?.name ?? '',
          albumId: (item.al ?? item.album)?.id ?? '',
          source: 'wy',
          interval: formatPlayTime((item.dt ?? item.duration ?? 0) / 1000),
          songmid: item.id,
          img: (item.al ?? item.album)?.picUrl ?? '',
          lrc: null,
          types,
          _types,
          typeUrl: {},
          meta: {
            songId: item.id,
            albumName: (item.al ?? item.album)?.name ?? '',
            albumId: (item.al ?? item.album)?.id ?? '',
            picUrl: (item.al ?? item.album)?.picUrl ?? '',
            qualitys: types,
            _qualitys: _types,
            fee: item.fee,
            originCoverType: item.originCoverType,
            noCopyrightRcmd: item.noCopyrightRcmd,
            mv: item.mv,
          },
        }
      })
  },

  async search(str, page = 1, limit = this.limit, retryNum = 0, options = {}) {
    if (limit == null) limit = this.limit
    let lastError
    for (let attempt = retryNum; attempt < 3; attempt++) {
      try {
        const result = await this.musicSearch(str, page, limit)
        if (!result || result.code !== 200) throw new Error('NetEase song search failed')
        const data = result.result ?? result.data
        const songs = data?.songs ?? data?.resources
        // A successful empty result is valid; a missing payload should be retried.
        if (!data || (songs != null && !Array.isArray(songs))) throw new Error('Invalid NetEase search response')
        let list = this.handleResult(songs ?? [])
        if (page === 1 && options.enableSerpApi) {
          const serpList = await this.searchBySerpApi(str)
          if (serpList.length) list = uniqueListBySongId([...serpList, ...list])
        }
        this.total = Math.max(Number(data.songCount ?? data.totalCount) || 0, list.length)
        this.page = page
        this.allPage = this.total ? Math.ceil(this.total / limit) : 0
        return { list, allPage: this.allPage, limit, total: this.total, source: 'wy' }
      } catch (error) {
        lastError = error
      }
    }
    throw lastError ?? new Error('try max num')
  },

  searchSinger(str, page = 1, limit = 20, retryNum = 0) {
    if (++retryNum > 3) return Promise.reject(new Error('try max num'))
    const searchRequest = eapiRequest('/api/cloudsearch/pc', {
      s: str,
      type: 100,
      limit,
      total: page === 1,
      offset: limit * (page - 1),
    })
    return searchRequest.promise.then(({ body: result }) => {
      if (!result || result.code !== 200) return this.searchSinger(str, page, limit, retryNum)
      const list = this.handleSingerResult(result.result.artists)
      return {
        list,
        total: result.result.artistCount || 0,
        allPage: Math.ceil((result.result.artistCount || 0) / limit),
        limit,
        source: 'wy',
      }
    })
  },

  searchAlbum(str, page = 1, limit = 20, retryNum = 0) {
    if (++retryNum > 3) return Promise.reject(new Error('try max num'))
    const searchRequest = eapiRequest('/api/cloudsearch/pc', {
      s: str,
      type: 10,
      limit,
      total: page === 1,
      offset: limit * (page - 1),
    })
    return searchRequest.promise.then(({ body: result }) => {
      if (!result || result.code !== 200) return this.searchAlbum(str, page, limit, retryNum)
      const list = this.handleAlbumResult(result.result.albums)
      return {
        list,
        total: result.result.albumCount || 0,
        allPage: Math.ceil((result.result.albumCount || 0) / limit),
        limit,
        source: 'wy',
      }
    })
  },
  handleSingerResult(rawList) {
    if (!rawList) return []
    return rawList.map(item => ({
      id: item.id,
      name: item.name,
      picUrl: item.picUrl,
      alias: item.alias,
      albumSize: item.albumSize,
      source: 'wy',
    }))
  },

  handleAlbumResult(rawList) {
    if (!rawList) return []
    return rawList.map(item => ({
      id: item.id,
      name: item.name,
      picUrl: item.picUrl,
      artistName: item.artist.name,
      artistId: item.artist.id,
      size: item.size,
      publishTime: item.publishTime,
      source: 'wy',
    }))
  },

}
