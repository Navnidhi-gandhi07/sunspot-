"""AWS Lambda proxy entrypoint for HTTP API Gateway (payload format v2)."""
from sunspot.api import dispatch
def handler(event,context):
    method=event.get('requestContext',{}).get('http',{}).get('method','GET')
    path=event.get('rawPath','/')
    status,content_type,body=dispatch(path,event.get('rawQueryString',''),method)
    return {'statusCode':status,'headers':{'content-type':content_type,'cache-control':'no-store'},'body':body,'isBase64Encoded':False}
